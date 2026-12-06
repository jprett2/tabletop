import {
    ActionSource,
    assertExists,
    GameEngine,
    PlayerStatus,
    type Game,
    type GameAction,
    type StartingPositionAssignment
} from '@tabletop/common'
import { Definition } from '../definition/definition.js'
import { IberianRailwaysRuntime } from '../definition/runtime.js'
import {
    HydratedIberianRailwaysGameState,
    type IberianRailwaysGameState
} from '../model/gameState.js'
import type { IberianRailwaysPlayerState } from '../model/playerState.js'

export const engine = new GameEngine(IberianRailwaysRuntime)
export const masterSeed = '0123456789abcdef0123456789abcdef'

// Invented seats for specs and scenarios, in the order the game lists them before the draw.
export const SEATS = [
    { id: 'dana', name: 'Dana' },
    { id: 'rhys', name: 'Rhys' },
    { id: 'ann', name: 'Ann' },
    { id: 'tovah', name: 'Tovah' },
    { id: 'imre', name: 'Imre' }
] as const

export function seatIds(playerCount: number): string[] {
    return SEATS.slice(0, playerCount).map((seat) => seat.id)
}

export function createGame(playerCount: number): Game {
    return createGameFor(seatIds(playerCount))
}

// A game for any list of player ids, named after the invented seats where they match.
export function createGameFor(playerIds: readonly string[]): Game {
    return IberianRailwaysRuntime.initializer.initializeGame(
        {
            id: 'iberian-railways-test',
            typeId: Definition.info.id,
            ownerId: 'dana',
            seed: 11,
            config: {},
            players: playerIds.map((playerId) => ({
                id: playerId,
                name: SEATS.find((seat) => seat.id === playerId)?.name ?? playerId,
                isHuman: true,
                status: PlayerStatus.Joined
            }))
        },
        Definition
    )
}

// A started game's state. Without an assignment the seat order is the seed's draw.
export function freshState(
    playerCount = 4,
    options: { seed?: string; startingPositions?: StartingPositionAssignment } = {}
): HydratedIberianRailwaysGameState {
    const { initialState } = engine.startGame(createGame(playerCount), {
        masterSeed: options.seed ?? masterSeed,
        startingPositions: options.startingPositions
    })
    return new HydratedIberianRailwaysGameState(initialState)
}

// A fresh four-seat game in the listed seat order, with some fields replaced, hydrated (and so
// validated) again.
export function stateWith(
    changes: Partial<IberianRailwaysGameState>,
    playerCount = 4
): HydratedIberianRailwaysGameState {
    const fresh = freshState(playerCount, {
        startingPositions: { playerIds: seatIds(playerCount) }
    })
    return new HydratedIberianRailwaysGameState({ ...fresh.dehydrate(), ...changes })
}

export type PlayerChanges = Readonly<Record<string, Partial<IberianRailwaysPlayerState>>>

// As stateWith, with some players' fields replaced too, by player id.
export function stateWithPlayers(
    playerChanges: PlayerChanges,
    changes: Partial<IberianRailwaysGameState> = {},
    playerCount = 4
): HydratedIberianRailwaysGameState {
    const players = freshState(playerCount, {
        startingPositions: { playerIds: seatIds(playerCount) }
    })
        .dehydrate()
        .players.map((player) => ({ ...player, ...playerChanges[player.playerId] }))
    return stateWith({ players, ...changes }, playerCount)
}

export type ActionRun = {
    // Once the user action and every system action it led to have run.
    after: HydratedIberianRailwaysGameState
    // Once the user action alone has run.
    afterAction: HydratedIberianRailwaysGameState
    processed: GameAction[]
}

// Runs one user action and the system actions it leads to through the engine.
export function runAction(
    state: HydratedIberianRailwaysGameState,
    fields: Omit<GameAction, 'id' | 'gameId' | 'source'> & Record<string, unknown>
): ActionRun {
    const before = state.dehydrate()
    const result = engine.executeCanonicalAction({
        game: createGameFor(before.players.map((player) => player.playerId)),
        state: before,
        action: {
            id: `a${before.actionCount}`,
            gameId: before.gameId,
            source: ActionSource.User,
            ...fields
        }
    })
    const [userTransition] = result.actionCascade.transitions
    assertExists(userTransition, 'The engine ran the action')
    return {
        after: new HydratedIberianRailwaysGameState(result.updatedState),
        afterAction: new HydratedIberianRailwaysGameState(userTransition.after),
        processed: result.processedActions
    }
}
