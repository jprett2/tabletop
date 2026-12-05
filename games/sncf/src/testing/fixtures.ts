import { GameEngine, PlayerStatus, assert, assertExists, type Game } from '@tabletop/common'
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
    type BuildingTurn,
    type SncfGameState,
    type Track,
    type Trade
} from '../model/gameState.js'
import type { Shares } from '../model/playerState.js'

export const engine = new GameEngine(SncfRuntime)
export const masterSeed = '0123456789abcdef0123456789abcdef'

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

// The seats in the fixture order, Dana first and holding the Locomotive.
export function freshState(playerCount = 4, mapId?: MapId): HydratedSncfGameState {
    const game = createGame(playerCount, 11, mapId)
    const { initialState } = engine.startGame(game, {
        masterSeed,
        startingPositions: { playerIds: fixturePlayerIds(playerCount) }
    })
    return new HydratedSncfGameState(initialState)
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

// A state with the recipe's position. Each seat's share count is the sum of its shares, and each
// box not set by the recipe holds the cubes the marker, the track and the shares leave.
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

    for (const [playerId, shares] of Object.entries(recipe.shares ?? {})) {
        const player = state.getPlayerState(playerId)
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

function cubesLeftForBox(state: SncfGameState, railroadId: RailroadId): number {
    const track = Object.values(state.track).filter((railroadIds) =>
        railroadIds.includes(railroadId)
    ).length
    const shares = state.players.reduce((sum, player) => sum + (player.shares[railroadId] ?? 0), 0)
    return CUBES_PER_RAILROAD - MARKERS_PER_RAILROAD - track - shares
}
