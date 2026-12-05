import {
    ActionSource,
    GameEngine,
    PlayerStatus,
    assert,
    assertExists,
    type Game,
    type GameAction
} from '@tabletop/common'
import type { MapId } from '../data/maps.js'
import {
    CUBES_PER_RAILROAD,
    MARKERS_PER_RAILROAD,
    RAILROAD_IDS,
    type RailroadId
} from '../data/railroads.js'
import { Definition } from '../definition/definition.js'
import { SncfRuntime } from '../definition/runtime.js'
import type { MachineState } from '../definition/states.js'
import {
    HydratedSncfGameState,
    SncfGameStateValidator,
    type BuildingTurn,
    type SncfGameState,
    type SncfProjectedState,
    type Track,
    type Trade
} from '../model/gameState.js'
import type { Shares } from '../model/playerState.js'
import { trackCount } from '../rules/track.js'

export const engine = new GameEngine(SncfRuntime)
export const masterSeed = '0123456789abcdef0123456789abcdef'

// A fixture's state as the canonical data the host keeps, every seat's holdings in it.
export function canonicalOf(state: HydratedSncfGameState): SncfGameState {
    const data = state.dehydrate()
    assert(SncfGameStateValidator.Check(data), 'A fixture state holds every seat’s shares')
    return data
}

// What a seat sees of the canonical state: its own holdings, and every public count.
export function seatView(state: HydratedSncfGameState, playerId: string): SncfProjectedState {
    return SncfRuntime.visibility.state.project(
        canonicalOf(state),
        { kind: 'player', playerId },
        { config: {} }
    )
}

// What a spectator sees: no seat's holdings until the end.
export function spectatorView(state: HydratedSncfGameState): SncfProjectedState {
    return SncfRuntime.visibility.state.project(
        canonicalOf(state),
        { kind: 'spectator' },
        { config: {} }
    )
}

// Seats in specs use invented names; ids are the names in lower case.
export const FIXTURE_PLAYER_IDS = ['dana', 'rhys', 'ann', 'tovah', 'imre', 'bea'] as const

export function fixturePlayerIds(playerCount: number): string[] {
    return FIXTURE_PLAYER_IDS.slice(0, playerCount)
}

export function createGame(playerCount: number, seed = 11, mapId?: MapId): Game {
    return createGameFor(fixturePlayerIds(playerCount), seed, mapId)
}

export function createGameFor(playerIds: readonly string[], seed = 11, mapId?: MapId): Game {
    return SncfRuntime.initializer.initializeGame(
        {
            id: 'sncf-test',
            typeId: Definition.info.id,
            ownerId: 'owner',
            seed,
            config: mapId === undefined ? {} : { map: mapId },
            players: playerIds.map((playerId) => ({
                id: playerId,
                name: playerId,
                isHuman: true,
                status: PlayerStatus.Joined
            }))
        },
        Definition
    )
}

// A started table, the seats in the fixture order, Dana first and holding the Locomotive. The game
// carries what the engine needs to project and guard each seat's view.
export function startedTable(
    playerCount = 4,
    mapId?: MapId
): { game: Game; state: HydratedSncfGameState } {
    const { startedGame, initialState } = engine.startGame(createGame(playerCount, 11, mapId), {
        masterSeed,
        startingPositions: { playerIds: fixturePlayerIds(playerCount) }
    })
    return { game: startedGame, state: new HydratedSncfGameState(initialState) }
}

export function freshState(playerCount = 4, mapId?: MapId): HydratedSncfGameState {
    return startedTable(playerCount, mapId).state
}

export type StateRecipe = {
    playerCount?: number
    // The map the game is created on; France when absent.
    mapId?: MapId
    machineState?: MachineState
    // The seat whose turn it is; the Locomotive's seat when absent.
    currentPlayerId?: string
    shares?: Record<string, Shares>
    track?: Track
    // Box counts the recipe sets; every other box holds what the cubes leave it.
    boxes?: Partial<Record<RailroadId, number>>
    points?: Partial<Record<RailroadId, number>>
    building?: BuildingTurn
    trade?: Trade
}

// A state with the recipe's position. Each seat holds the recipe's shares, or none, and its share
// count is their sum; each box not set by the recipe holds the cubes the marker, the track and the
// shares leave.
export function buildState(recipe: StateRecipe = {}): HydratedSncfGameState {
    const { playerCount = 4 } = recipe
    const state = freshState(playerCount, recipe.mapId)

    if (recipe.machineState !== undefined) {
        state.machineState = recipe.machineState
    }
    const currentPlayerId = recipe.currentPlayerId ?? state.turnManager.turnOrder[0]
    assertExists(currentPlayerId, 'A fixture needs players')
    assert(state.turnManager.turnOrder.includes(currentPlayerId), `No player ${currentPlayerId}`)
    state.turnManager.series = []
    state.turnManager.startTurn(currentPlayerId, state.actionCount)
    state.activePlayerIds = [currentPlayerId]

    for (const playerId of Object.keys(recipe.shares ?? {})) {
        assertExists(state.findPlayerState(playerId), `No player ${playerId}`)
    }
    for (const player of state.players) {
        const shares = recipe.shares?.[player.playerId] ?? {}
        player.shares = { ...shares }
        player.shareCount = Object.values(shares).reduce((sum, count) => sum + (count ?? 0), 0)
    }
    state.track = structuredClone(recipe.track ?? {})
    for (const railroadId of RAILROAD_IDS) {
        state.boxes[railroadId] = recipe.boxes?.[railroadId] ?? cubesLeftForBox(state, railroadId)
        state.points[railroadId] = recipe.points?.[railroadId] ?? 0
    }
    if (recipe.building) {
        state.building = { ...recipe.building }
    }
    if (recipe.trade) {
        state.trade = { ...recipe.trade }
    }

    return new HydratedSncfGameState(state.dehydrate())
}

function cubesLeftForBox(state: HydratedSncfGameState, railroadId: RailroadId): number {
    const track = trackCount(state.track, railroadId)
    const shares = state.players.reduce((sum, player) => sum + player.sharesOf(railroadId), 0)
    return CUBES_PER_RAILROAD - MARKERS_PER_RAILROAD - track - shares
}

export type ActionRun = {
    before: SncfGameState
    after: HydratedSncfGameState
    processed: GameAction[]
}

// Runs one user action and its whole cascade of system actions through the engine, as the host
// does.
export function runAction(
    state: HydratedSncfGameState,
    fields: Omit<GameAction, 'id' | 'gameId' | 'source'> & Record<string, unknown>
): ActionRun {
    const before = canonicalOf(state)
    const result = engine.executeCanonicalAction({
        game: createGame(state.players.length, 11, state.mapId),
        state: before,
        action: {
            id: `a${before.actionCount}`,
            gameId: before.gameId,
            source: ActionSource.User,
            ...fields
        }
    })
    return {
        before,
        after: new HydratedSncfGameState(result.updatedState),
        processed: result.processedActions
    }
}

// Runs the actions one after another, returning every run.
export function runActions(
    state: HydratedSncfGameState,
    fieldsList: readonly (Omit<GameAction, 'id' | 'gameId' | 'source'> & Record<string, unknown>)[]
): ActionRun[] {
    const runs: ActionRun[] = []
    let current = state
    for (const fields of fieldsList) {
        const run = runAction(current, fields)
        runs.push(run)
        current = run.after
    }
    return runs
}

// The action types the engine offers the seat in the state.
export function offeredTo(state: HydratedSncfGameState, playerId: string): string[] {
    return engine.getValidActionTypesForPlayer(
        createGame(state.players.length, 11, state.mapId),
        canonicalOf(state),
        playerId
    )
}
