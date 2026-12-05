import {
    ActionSource,
    assert,
    assertExists,
    getPrng,
    type Game,
    type GameAction,
    type RandomFunction
} from '@tabletop/common'
import { districtsHeld } from '../data/claims.js'
import { coloradoBoard } from '../data/coloradoMap.js'
import { ActionType } from '../definition/actions.js'
import type {
    ColoradoMidlandGameState,
    HydratedColoradoMidlandGameState
} from '../model/gameState.js'
import { legalPlacements, type LegalPlacement } from '../rules/placement.js'
import { citiesWithRoom } from '../rules/startRailroad.js'
import { unusedColourGroups } from '../rules/supply.js'
import { createGame, engine, hydrated, masterSeed, seatIds } from './fixtures.js'

// For specs only: a driver that plays every seat of a test game by picking among the actions the
// engine offers. It is no player: it is never registered, offered as a seat, or exported from the
// package, and it plays no better than chance.

export type UserInput = Omit<GameAction, 'id' | 'gameId' | 'source'> & Record<string, unknown>

// One user action as submitted, and its whole cascade.
export type DrivenStep = {
    input: UserInput
    before: ColoradoMidlandGameState
    after: ColoradoMidlandGameState
    processed: GameAction[]
}

export type DrivenGame = {
    game: Game
    initial: ColoradoMidlandGameState
    steps: DrivenStep[]
    history: GameAction[]
    final: ColoradoMidlandGameState
}

const MAX_STEPS = 5_000
// How often a turn shuts a mine down or starts a railroad when it may, rather than building.
const SHUT_DOWN_CHANCE = 0.15
const START_CHANCE = 0.2
// How often a placement is any legal one rather than one of the cheapest.
const ANY_PLACEMENT_CHANCE = 0.1
const DECLINE_CHANCE = 0.25

// Picks every choice from a stream seeded by the given seed, so a seed plays the same game each time.
export class TestDriver {
    private readonly random: RandomFunction

    constructor(seed: number) {
        this.random = getPrng(seed)
    }

    choose(game: Game, data: ColoradoMidlandGameState): UserInput {
        const [playerId] = data.activePlayerIds
        assertExists(playerId, `Stalled: no player decides in ${data.machineState}`)
        const offered = engine.getValidActionTypesForPlayer(game, data, playerId)
        assert(
            offered.length > 0,
            `Stalled: ${playerId} is offered nothing in ${data.machineState}`
        )
        const state = hydrated(data)
        if (offered.includes(ActionType.ChooseFirstRailroad)) {
            const railroadId = this.pick(unusedColourGroups(state.railroads))
            return { type: ActionType.ChooseFirstRailroad, playerId, railroadId }
        }
        if (offered.includes(ActionType.PlaceClaim)) {
            const districtId = this.pick(districtsHeld(state.getPlayerState(playerId).holdings))
            return { type: ActionType.PlaceClaim, playerId, districtId }
        }
        if (offered.includes(ActionType.TakeOverGroup)) {
            if (this.random() < DECLINE_CHANCE) {
                return { type: ActionType.DeclineTakeover, playerId }
            }
            const groupId = this.pick(unusedColourGroups(state.railroads))
            return { type: ActionType.TakeOverGroup, playerId, groupId }
        }
        if (offered.includes(ActionType.FinishBuild)) {
            return { type: ActionType.FinishBuild, playerId }
        }
        if (offered.includes(ActionType.BuildTrack)) {
            const { railroadId, hexId } = this.placement(state)
            return { type: ActionType.BuildTrack, playerId, railroadId, hexId }
        }
        if (offered.includes(ActionType.StartRailroad) && this.random() < START_CHANCE) {
            const groupId = this.pick(unusedColourGroups(state.railroads))
            const cityId = this.pick(citiesWithRoom(coloradoBoard(), state.track))
            return { type: ActionType.StartRailroad, playerId, groupId, cityId }
        }
        if (offered.includes(ActionType.ShutDownMine) && this.random() < SHUT_DOWN_CHANCE) {
            return this.shutDown(state, playerId)
        }
        if (offered.includes(ActionType.Build)) {
            return { type: ActionType.Build, playerId }
        }
        throw new Error(`${playerId} is offered nothing the driver can choose: ${offered.join()}`)
    }

    private placement(state: HydratedColoradoMidlandGameState): LegalPlacement {
        const pointsLeft = state.building?.pointsLeft
        assertExists(pointsLeft, 'No Build is open')
        const placements = legalPlacements(coloradoBoard(), state, pointsLeft)
        if (this.random() < ANY_PLACEMENT_CHANCE) {
            return this.pick(placements)
        }
        const cheapest = Math.min(...placements.map((placement) => placement.cost))
        return this.pick(placements.filter((placement) => placement.cost === cheapest))
    }

    private shutDown(state: HydratedColoradoMidlandGameState, playerId: string): UserInput {
        const ownMines = state.mineTrack.flatMap((mine) =>
            mine?.playerId === playerId ? [mine.mineId] : []
        )
        const held = districtsHeld(state.getPlayerState(playerId).holdings)
        return {
            type: ActionType.ShutDownMine,
            playerId,
            mineId: this.pick(ownMines),
            ...(held.length === 0 ? {} : { replacementDistrictId: this.pick(held) })
        }
    }

    private pick<T>(options: readonly T[]): T {
        const option = options[Math.floor(this.random() * options.length)]
        assertExists(option, 'The driver has nothing to choose from')
        return option
    }
}

// A seeded test game, the seats in turn order as listed.
export function startDrivenGame(playerCount: number, seed: number) {
    const game = createGame(playerCount, seed)
    const { initialState } = engine.startGame(game, {
        masterSeed: `${masterSeed.slice(0, -4)}${String(seed).padStart(4, '0')}`,
        startingPositions: { playerIds: seatIds(playerCount) }
    })
    return { game, initial: initialState }
}

export function submit(game: Game, state: ColoradoMidlandGameState, input: UserInput): DrivenStep {
    const action = {
        id: `driven-${state.actionCount}`,
        gameId: state.gameId,
        source: ActionSource.User,
        ...input
    }
    const result = engine.executeCanonicalAction({ game, state, action })
    return { input, before: state, after: result.updatedState, processed: result.processedActions }
}

// Plays a seeded game until it ends, or until `stop` holds after a step.
export function driveGame(
    playerCount: number,
    seed: number,
    stop: (state: ColoradoMidlandGameState) => boolean = () => false
): DrivenGame {
    const { game, initial } = startDrivenGame(playerCount, seed)
    const driver = new TestDriver(seed)
    const steps: DrivenStep[] = []
    let state = initial
    while (state.result === undefined && !stop(state)) {
        assert(steps.length < MAX_STEPS, 'The driven game did not finish')
        const step = submit(game, state, driver.choose(game, state))
        steps.push(step)
        state = step.after
    }
    return { game, initial, steps, history: steps.flatMap((step) => step.processed), final: state }
}
