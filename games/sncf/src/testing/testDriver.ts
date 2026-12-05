import {
    ActionSource,
    assert,
    assertExists,
    getPrng,
    Visibility,
    type Game,
    type GameAction,
    type RandomFunction
} from '@tabletop/common'
import type { BoardMap, CityId } from '../data/boardMap.js'
import { boardMap } from '../data/boardMaps.js'
import type { HexId } from '../data/hexes.js'
import type { MapId } from '../data/maps.js'
import type { RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import { SncfRuntime } from '../definition/runtime.js'
import {
    HydratedSncfGameState,
    type SncfGameState,
    type SncfProjectedState
} from '../model/gameState.js'
import { buildableRailroads, legalPlacements } from '../rules/placement.js'
import { startableRailroads, startCities } from '../rules/startRailroad.js'
import { buyableRailroads, sellableRailroads } from '../rules/stock.js'
import { createGame, engine, fixturePlayerIds, masterSeed } from './fixtures.js'

// For specs only, and never in a runtime path: a seeded driver that plays whole games through the
// engine, so the specs can check a game from setup to the end. It is no player of the game: it
// takes one of the actions the engine offers, by its seeded stream, reading only the deciding
// seat's own guarded view.
//
// - 'cities': builds or trades about as often, entering cities more often than not, so games
//   reach Marseille; on Germany it starts a railroad now and then, in a purple city more often
//   than not, and only this habit plays Germany through to its end.
// - 'boxes': trades every turn, selling the colour with the fullest box and buying from the
//   emptiest, so boxes run dry; on Germany it starts a railroad only when it must.
export type DriverHabit = 'cities' | 'boxes'

export type DriverInput = { type: ActionType; playerId: string } & Record<string, unknown>

// One user action as the driver submitted it, its whole cascade, and what the deciding seat saw.
export type DriverStep = {
    submitted: GameAction
    before: SncfGameState
    after: SncfGameState
    processed: GameAction[]
    // The action types the engine offered the seat on its own view, and on the canonical state.
    offeredOnView: string[]
    offeredCanonical: string[]
    // The seat's own client applying the action to its view: the same view the host's result
    // projects for it, or a wait for the host when the cascade reads what the view hides.
    optimistic: 'same' | 'differs' | 'waits-for-host'
}

export type DrivenGame = {
    game: Game
    initial: SncfGameState
    steps: DriverStep[]
    final: SncfGameState
}

const MAX_STEPS = 3_000
// How often a 'cities' build stops before it must, once a track is down.
const EARLY_END_CHANCE = 0.25
const CITY_PREFERENCE = 0.6
// How often a 'cities' turn on Germany starts a railroad when it may, and picks a purple city.
const START_CHANCE = 0.3
const PURPLE_PREFERENCE = 0.5

// A table's master seed for the given seed, so each seed plays its own game.
export function seededMasterSeed(seed: number): string {
    return `${masterSeed.slice(0, -2)}${String(seed % 100).padStart(2, '0')}`
}

// A started game on the given map, the seats in the fixture order.
export function startSeededGame(
    playerCount: number,
    seed: number,
    mapId?: MapId
): { game: Game; initial: SncfGameState } {
    const { startedGame, initialState } = engine.startGame(createGame(playerCount, seed, mapId), {
        masterSeed: seededMasterSeed(seed),
        startingPositions: { playerIds: fixturePlayerIds(playerCount) }
    })
    const initial = SncfRuntime.canonicalStateValidator.Check(initialState)
        ? initialState
        : undefined
    assertExists(initial, 'The host holds the canonical state')
    return { game: startedGame, initial }
}

// The canonical state as the seat sees it: its own holdings and every public count.
export function viewOf(game: Game, state: SncfGameState, playerId: string) {
    return SncfRuntime.visibility.state.project(
        state,
        { kind: 'player', playerId },
        { config: game.config }
    )
}

// The seat's view, guarded as the engine guards a seat's own play: reading another seat's
// holdings throws.
function guardedView(
    game: Game,
    view: SncfProjectedState,
    playerId: string
): HydratedSncfGameState {
    return SncfRuntime.visibility.state.guardForExecution(
        new HydratedSncfGameState(view),
        { kind: 'player', playerId },
        { config: game.config }
    )
}

export class TestDriver {
    private readonly random: RandomFunction

    constructor(
        seed: number,
        private readonly habit: DriverHabit
    ) {
        this.random = getPrng(seed)
    }

    // The deciding seat's next action, chosen from its own guarded view.
    choose(game: Game, state: SncfGameState): { input: DriverInput; offeredOnView: string[] } {
        const [playerId] = state.activePlayerIds
        assertExists(playerId, `Stalled: no seat decides in ${state.machineState}`)
        const view = viewOf(game, state, playerId)
        // The engine guards the view itself when given the seat's perspective.
        const offeredOnView = engine.getValidActionTypesForPlayer(game, view, playerId, {
            perspective: { kind: 'player', playerId }
        })
        assert(offeredOnView.length > 0, `Stalled: ${playerId} is offered nothing`)
        const guarded = guardedView(game, view, playerId)
        return { input: this.inputFor(guarded, playerId, offeredOnView), offeredOnView }
    }

    private inputFor(
        view: HydratedSncfGameState,
        playerId: string,
        offered: readonly string[]
    ): DriverInput {
        const board = boardMap(view.mapId)
        const mayTrade = offered.includes(ActionType.SellShare)
        const mayBuild = offered.includes(ActionType.ChooseBuild)
        const mayStart = offered.includes(ActionType.StartRailroad)
        const mustStart = mayStart && !mayTrade && !mayBuild
        if (mustStart || (mayStart && this.habit === 'cities' && this.random() < START_CHANCE)) {
            return {
                type: ActionType.StartRailroad,
                playerId,
                railroadId: this.pick(startableRailroads(view)),
                cityId: this.startCityChoice(board, startCities(board, view.track))
            }
        }
        if (mayTrade || mayBuild) {
            const trades = mayTrade && (this.habit === 'boxes' || !mayBuild || this.random() < 0.5)
            if (trades) {
                return {
                    type: ActionType.SellShare,
                    playerId,
                    railroadId: this.saleChoice(view, playerId)
                }
            }
            return {
                type: ActionType.ChooseBuild,
                playerId,
                railroadId: this.pick(buildableRailroads(board, view))
            }
        }
        if (offered.includes(ActionType.BuyShares)) {
            const railroadId = this.buyChoice(view)
            const count = view.boxes[railroadId] >= 2 && this.random() < 0.7 ? 2 : 1
            return { type: ActionType.BuyShares, playerId, railroadId, count }
        }
        const placed = view.building?.placed ?? 0
        const stops =
            offered.includes(ActionType.EndBuild) && placed > 0 && this.random() < EARLY_END_CHANCE
        if (offered.includes(ActionType.BuildTrack) && !stops) {
            assertExists(view.building, 'A track is offered only in a build')
            return {
                type: ActionType.BuildTrack,
                playerId,
                hexId: this.trackChoice(
                    board,
                    legalPlacements(board, view, view.building.railroadId)
                )
            }
        }
        if (offered.includes(ActionType.EndBuild)) {
            return { type: ActionType.EndBuild, playerId }
        }
        throw Error(`Stalled: ${playerId} is offered ${offered.join(', ')}, none the driver plays`)
    }

    private saleChoice(view: HydratedSncfGameState, playerId: string): RailroadId {
        const sellable = sellableRailroads(view, playerId)
        if (this.habit === 'boxes') {
            return this.most(sellable, (railroadId) => view.boxes[railroadId])
        }
        return this.pick(sellable)
    }

    private buyChoice(view: HydratedSncfGameState): RailroadId {
        const buyable = buyableRailroads(view)
        if (this.habit === 'boxes') {
            return this.most(buyable, (railroadId) => -view.boxes[railroadId])
        }
        return this.pick(buyable)
    }

    // A purple city more often than not, when one may take the start.
    private startCityChoice(board: BoardMap, cityIds: readonly CityId[]): CityId {
        const purple = cityIds.filter((cityId) => board.city(cityId).colour === 'purple')
        return this.pick(purple.length > 0 && this.random() < PURPLE_PREFERENCE ? purple : cityIds)
    }

    // A city more often than not, when the build can enter one.
    private trackChoice(board: BoardMap, hexIds: readonly HexId[]): HexId {
        const cities = hexIds.filter((hexId) => board.cityIn(hexId) !== undefined)
        return this.pick(cities.length > 0 && this.random() < CITY_PREFERENCE ? cities : hexIds)
    }

    private most(
        railroadIds: readonly RailroadId[],
        score: (id: RailroadId) => number
    ): RailroadId {
        const best = railroadIds.reduce<RailroadId | undefined>(
            (chosen, railroadId) =>
                chosen === undefined || score(railroadId) > score(chosen) ? railroadId : chosen,
            undefined
        )
        assertExists(best, 'The driver has a railroad to choose')
        return best
    }

    private pick<T>(options: readonly T[]): T {
        const option = options[Math.floor(this.random() * options.length)]
        assertExists(option, 'The driver has something to choose')
        return option
    }
}

// A value as JSON with every object's keys in order, so two states compare by content alone.
function sortedJson(value: unknown): string {
    return JSON.stringify(value, (_key, inner: unknown) =>
        typeof inner === 'object' && inner !== null && !Array.isArray(inner)
            ? Object.fromEntries(
                  Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
              )
            : inner
    )
}

// The seat's own client applying the action to its view, compared with the host's result as the
// seat sees it.
function optimisticOutcome(
    game: Game,
    before: SncfGameState,
    after: SncfGameState,
    submitted: GameAction
): DriverStep['optimistic'] {
    const playerId = submitted.playerId
    assertExists(playerId, 'A user action names its seat')
    const perspective = { kind: 'player', playerId } as const
    try {
        const local = engine.executeAction({
            game,
            state: viewOf(game, before, playerId),
            action: submitted,
            perspective
        }).updatedState
        const { id: _localId, ...localView } = local
        const { id: _hostId, ...hostView } = viewOf(game, after, playerId)
        return sortedJson(localView) === sortedJson(hostView) ? 'same' : 'differs'
    } catch (error) {
        if (error instanceof Visibility.UnavailableProjectedValueError) {
            return 'waits-for-host'
        }
        throw error
    }
}

// Plays a whole game from setup through the engine, one user action and its cascade at a time:
// the driver decides from the deciding seat's own view and the host executes on the canonical
// state.
export function driveGame(
    playerCount: number,
    seed: number,
    habit: DriverHabit,
    mapId?: MapId
): DrivenGame {
    const { game, initial } = startSeededGame(playerCount, seed, mapId)
    const driver = new TestDriver(seed, habit)
    const steps: DriverStep[] = []
    let state = initial
    while (state.result === undefined) {
        assert(steps.length < MAX_STEPS, `Stalled: no end within ${MAX_STEPS} actions`)
        const { input, offeredOnView } = driver.choose(game, state)
        const submitted: GameAction = {
            id: `driven-${state.actionCount}`,
            gameId: state.gameId,
            source: ActionSource.User,
            ...input
        }
        const offeredCanonical = engine.getValidActionTypesForPlayer(game, state, input.playerId)
        const { updatedState, processedActions } = engine.executeCanonicalAction({
            game,
            state,
            action: submitted
        })
        const after = SncfRuntime.canonicalStateValidator.Check(updatedState)
            ? updatedState
            : undefined
        assertExists(after, 'The host keeps the canonical state')
        steps.push({
            submitted,
            before: state,
            after,
            processed: processedActions,
            offeredOnView,
            offeredCanonical,
            optimistic: optimisticOutcome(game, state, after, submitted)
        })
        state = after
    }
    return { game, initial, steps, final: state }
}
