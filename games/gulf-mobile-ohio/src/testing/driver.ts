import {
    ActionSource,
    assert,
    assertExists,
    getPrng,
    type CanonicalActionTransition,
    type Game,
    type GameAction,
    type RandomFunction
} from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import type {
    GulfMobileOhioGameState,
    HydratedGulfMobileOhioGameState
} from '../model/gameState.js'
import {
    auctionableCommonIds,
    charterableRailroadIds,
    presidentialRailroadIds
} from '../rules/actionsOffered.js'
import { minimumBid } from '../rules/auction.js'
import { buildLimits, treasuryOf } from '../rules/build.js'
import { homeOptions, leadingColours } from '../rules/charter.js'
import { legalPlacements } from '../rules/placement.js'
import { createGame, engine, hydrated, masterSeed, seatIds, type UserInput } from './fixtures.js'

// For specs only: a driver that plays every seat of a test game on a test board by picking among
// the actions the engine offers. It is no player: it is never registered, offered as a seat, or
// exported from the package, and it plays no better than chance. Each choice, an action and then
// its railroad, colour, city, hex or bid, is drawn from a stream seeded by the seed: uniformly, or,
// in its eager mode, keen to build (`DriverMode`).

// One user action as submitted, and its whole cascade, each processed action with the state after.
export type DrivenStep = {
    input: UserInput
    before: GulfMobileOhioGameState
    after: GulfMobileOhioGameState
    transitions: readonly CanonicalActionTransition<GulfMobileOhioGameState>[]
}

export type DrivenGame = {
    game: Game
    initial: GulfMobileOhioGameState
    steps: DrivenStep[]
    history: GameAction[]
    final: GulfMobileOhioGameState
}

// No seeded game comes near it; one that reaches it has not ended.
export const MAX_STEPS = 4_000

// Uniform: every action offered, and every railroad, colour, city, hex and bid amount, equally
// likely. Eager: while anything else is offered, such as a legal placement during a build, Pass and
// Finish build are taken only now and then, and a bid is the least allowed or a floor, whichever is
// more, capped at the bidder's cash; every other choice stays uniform.
export type DriverMode = 'uniform' | 'eager'

// The chance an eager driver takes Pass or Finish build while it could do something else.
export const EAGER_STOP_CHANCE = 0.05

// An eager driver's least bid, when the game allows less.
export const EAGER_BID_FLOOR = 12

const STOPS: readonly string[] = [ActionType.Pass, ActionType.FinishBuild]

export class TestDriver {
    private readonly random: RandomFunction

    constructor(
        seed: number,
        private readonly mode: DriverMode = 'uniform'
    ) {
        this.random = getPrng(seed)
    }

    choose(game: Game, data: GulfMobileOhioGameState): UserInput {
        const [playerId] = data.activePlayerIds
        assertExists(playerId, `Stalled: no player decides in ${data.machineState}`)
        const offered = engine.getValidActionTypesForPlayer(game, data, playerId)
        assert(
            offered.length > 0,
            `Stalled: ${playerId} is offered nothing in ${data.machineState}`
        )
        return this.input(hydrated(data), playerId, this.action(offered))
    }

    private action(offered: readonly string[]): string {
        const stops = offered.filter((type) => STOPS.includes(type))
        const others = offered.filter((type) => !STOPS.includes(type))
        if (this.mode === 'uniform' || stops.length === 0 || others.length === 0) {
            return this.pick(offered)
        }
        return this.random() < EAGER_STOP_CHANCE ? this.pick(stops) : this.pick(others)
    }

    private input(
        state: HydratedGulfMobileOhioGameState,
        playerId: string,
        type: string
    ): UserInput {
        switch (type) {
            case ActionType.CharterRailroad:
                return { type, playerId, railroadId: this.pick(charterableRailroadIds(state)) }
            case ActionType.AuctionCommon:
                return { type, playerId, railroadId: this.pick(auctionableCommonIds(state)) }
            case ActionType.PresidentialExpansion:
                return {
                    type,
                    playerId,
                    railroadId: this.pick(presidentialRailroadIds(state, playerId))
                }
            case ActionType.PlaceBid:
                return { type, playerId, amount: this.bid(state, playerId) }
            case ActionType.ChooseColour:
                return { type, playerId, colour: this.pick(leadingColours(state)) }
            case ActionType.ChooseHome:
                return { type, playerId, cityId: this.pick(this.homes(state)) }
            case ActionType.PlaceCube:
                return { type, playerId, hexId: this.pick(this.placements(state)) }
            case ActionType.Pass:
            case ActionType.DropOut:
            case ActionType.FinishBuild:
                return { type, playerId }
            default:
                throw new Error(`${playerId} is offered ${type}, which the driver cannot take`)
        }
    }

    // Uniform: any amount from the least bid allowed to the bidder's cash. Eager: the least allowed
    // or the floor, whichever is more, capped at the bidder's cash.
    private bid(state: HydratedGulfMobileOhioGameState, playerId: string): number {
        const least = minimumBid(state.bidding())
        const cash = state.getPlayerState(playerId).cash
        assert(least <= cash, `${playerId} is offered a bid they cannot pay`)
        if (this.mode === 'eager') {
            return Math.min(cash, Math.max(least, EAGER_BID_FLOOR))
        }
        return least + Math.floor(this.random() * (cash - least + 1))
    }

    private homes(state: HydratedGulfMobileOhioGameState) {
        const building = state.building
        assertExists(building, 'No charter is in progress')
        return homeOptions(state.board, state, building.railroadId, treasuryOf(building))
    }

    private placements(state: HydratedGulfMobileOhioGameState) {
        const building = state.building
        assertExists(building, 'No build is in progress')
        return legalPlacements(
            state.board,
            state,
            building.railroadId,
            buildLimits(state, building)
        )
    }

    private pick<T>(options: readonly T[]): T {
        const option = options[Math.floor(this.random() * options.length)]
        assertExists(option, 'The driver has nothing to choose from')
        return option
    }
}

// A seeded test game on the Southern US, played on the test board the specs play it on, the seats
// in turn order as listed.
export function startDrivenGame(playerCount: number, seed: number) {
    const game = createGame(playerCount, 'south', seed)
    const { initialState } = engine.startGame(game, {
        masterSeed: `${masterSeed.slice(0, -4)}${String(seed).padStart(4, '0')}`,
        startingPositions: { playerIds: seatIds(playerCount) }
    })
    return { game, initial: initialState }
}

export function submit(game: Game, state: GulfMobileOhioGameState, input: UserInput): DrivenStep {
    const action = {
        id: `driven-${state.actionCount}`,
        gameId: state.gameId,
        source: ActionSource.User,
        ...input
    }
    const result = engine.executeCanonicalAction({ game, state, action })
    return {
        input,
        before: state,
        after: result.updatedState,
        transitions: result.actionCascade.transitions
    }
}

// Plays a seeded game until it ends.
export function driveGame(
    playerCount: number,
    seed: number,
    mode: DriverMode = 'uniform'
): DrivenGame {
    const { game, initial } = startDrivenGame(playerCount, seed)
    const driver = new TestDriver(seed, mode)
    const steps: DrivenStep[] = []
    let state = initial
    while (state.result === undefined) {
        assert(steps.length < MAX_STEPS, 'The driven game did not end')
        const step = submit(game, state, driver.choose(game, state))
        steps.push(step)
        state = step.after
    }
    return {
        game,
        initial,
        steps,
        history: steps.flatMap((step) => step.transitions.map((transition) => transition.action)),
        final: state
    }
}
