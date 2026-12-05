import {
    ActionSource,
    GameEngine,
    PlayerStatus,
    assertExists,
    type Game,
    type GameAction
} from '@tabletop/common'
import type { BoardMap } from '../data/boardMap.js'
import { claimCount, withClaims, type ClaimCounts } from '../data/claims.js'
import type { DistrictId } from '../data/coloradoMap.js'
import type { PlayerCount } from '../data/playerCounts.js'
import type { RailroadId } from '../data/railroads.js'
import { BUILD_POINTS } from '../data/terrain.js'
import { Definition } from '../definition/definition.js'
import { ColoradoMidlandRuntime } from '../definition/runtime.js'
import { MachineState } from '../definition/states.js'
import {
    HydratedColoradoMidlandGameState,
    type BuildingTurn,
    type ColoradoMidlandGameState,
    type RecordedEndTrigger,
    type MineOnTrack,
    type MineTrackPosition,
    type StartedRailroad,
    type Track
} from '../model/gameState.js'
import { legalPlacements, type BuildPosition } from '../rules/placement.js'
import { trackWith } from '../rules/track.js'

export const engine = new GameEngine(ColoradoMidlandRuntime)
export const masterSeed = '0123456789abcdef0123456789abcdef'

// Invented seats, five at most.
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

export function createGame(playerCount: number, seed = 11): Game {
    return ColoradoMidlandRuntime.initializer.initializeGame(
        {
            id: 'colorado-midland-test',
            typeId: Definition.info.id,
            ownerId: 'owner',
            seed,
            config: {},
            players: SEATS.slice(0, playerCount).map((seat) => ({
                id: seat.id,
                name: seat.name,
                isHuman: true,
                status: PlayerStatus.Joined
            }))
        },
        Definition
    )
}

// The seats in turn order as listed: Dana first.
export function freshState(playerCount = 4): HydratedColoradoMidlandGameState {
    const game = createGame(playerCount)
    const { initialState } = engine.startGame(game, {
        masterSeed,
        startingPositions: { playerIds: seatIds(playerCount) }
    })
    return new HydratedColoradoMidlandGameState(initialState)
}

let fixtureMines = 0

// A mine with an id of its own, as every claim placed on the Mine Track has, and the first of its
// district's cards unless another is named.
export function mine(
    districtId: DistrictId,
    playerId: string,
    scored = false,
    claimNumber = 1
): MineOnTrack {
    fixtureMines += 1
    return { mineId: `mine-${fixtureMines}`, districtId, claimNumber, playerId, scored }
}

export function railroad(id: RailroadId, ...takenOver: RailroadId[]): StartedRailroad {
    return { id, groups: [id, ...takenOver] }
}

// The track once the railroad has grown by `cubes` cubes, each at its first legal placement.
export function grownTrack(
    board: BoardMap,
    position: BuildPosition,
    railroadId: RailroadId,
    cubes: number
): Track {
    let track = position.track
    for (let placed = 0; placed < cubes; placed++) {
        const placement = legalPlacements(board, { ...position, track }, BUILD_POINTS).find(
            (candidate) => candidate.railroadId === railroadId
        )
        assertExists(placement, `${railroadId} has no room for cube ${placed + 1}`)
        track = trackWith(track, placement)
    }
    return track
}

// Districts whose fixture hexes lie off the specs' builds, so their mines pay no Big Bonus there.
const FILLER_DISTRICTS: readonly DistrictId[] = ['crested-butte', 'cripple-creek', 'ouray']

// A full Mine Track of filler mines, owned seat by seat from the first in turn order.
export function fillerMineTrack(turnOrder: readonly string[]): MineOnTrack[] {
    return Array.from({ length: 3 * turnOrder.length }, (_, index) =>
        mine(FILLER_DISTRICTS[index % FILLER_DISTRICTS.length], turnOrder[index % turnOrder.length])
    )
}

// The Holding less the player's own mines on the track, as far as it holds their districts.
function holdingLessMines(
    holdings: ClaimCounts,
    mineTrack: readonly MineTrackPosition[],
    playerId: string
): ClaimCounts {
    return mineTrack.reduce(
        (held, position) =>
            position?.playerId === playerId && claimCount(held, position.districtId) > 0
                ? withClaims(held, position.districtId, -1)
                : held,
        holdings
    )
}

export type StateRecipe = {
    playerCount?: PlayerCount
    // ChoosingAction when absent.
    machineState?: MachineState
    // The first in turn order when absent.
    turnPlayerId?: string
    track?: Track
    railroads?: StartedRailroad[]
    declinedTakeover?: RailroadId[]
    // A full track of filler mines when absent.
    mineTrack?: MineTrackPosition[]
    // The deal less the seat's own mines on the Mine Track for any seat not named.
    holdings?: Record<string, ClaimCounts>
    vp?: Record<string, number>
    building?: BuildingTurn
    endTriggers?: RecordedEndTrigger[]
}

export function stateAt(recipe: StateRecipe = {}): HydratedColoradoMidlandGameState {
    const state = freshState(recipe.playerCount ?? 4)
    const turnOrder = state.turnManager.turnOrder
    const turnPlayerId = recipe.turnPlayerId ?? turnOrder[0]
    assertExists(turnPlayerId, 'A fixture needs players')

    state.machineState = recipe.machineState ?? MachineState.ChoosingAction
    // Replace the turn setup opened, so the recipe's player holds the only open turn.
    state.turnManager.series = []
    state.turnManager.startTurn(turnPlayerId, state.actionCount)
    state.activePlayerIds = [turnPlayerId]

    state.track = structuredClone(recipe.track ?? {})
    state.railroads = structuredClone(recipe.railroads ?? [])
    state.declinedTakeover = [...(recipe.declinedTakeover ?? [])]
    state.mineTrack = structuredClone(recipe.mineTrack ?? fillerMineTrack(turnOrder))
    for (const player of state.players) {
        player.holdings = {
            ...(recipe.holdings?.[player.playerId] ??
                holdingLessMines(player.holdings, state.mineTrack, player.playerId))
        }
        player.vp = recipe.vp?.[player.playerId] ?? 0
    }
    if (recipe.building) {
        state.building = { ...recipe.building }
    }
    state.endTriggers = [...(recipe.endTriggers ?? [])]
    return new HydratedColoradoMidlandGameState(state.dehydrate())
}

export type ActionRun = {
    before: ColoradoMidlandGameState
    after: ColoradoMidlandGameState
    processed: GameAction[]
}

// Runs one user action and its whole cascade through the engine.
export function runAction(
    state: HydratedColoradoMidlandGameState,
    fields: Omit<GameAction, 'id' | 'gameId' | 'source'> & Record<string, unknown>
): ActionRun {
    const before = state.dehydrate()
    const action = {
        id: `a${before.actionCount}`,
        gameId: before.gameId,
        source: ActionSource.User,
        ...fields
    }
    const result = engine.executeCanonicalAction({
        game: createGame(state.players.length),
        state: before,
        action
    })
    return { before, after: result.updatedState, processed: result.processedActions }
}

export function undoRun(run: ActionRun): ColoradoMidlandGameState {
    return run.processed
        .toReversed()
        .reduce((state, action) => engine.undoProcessedAction({ state, action }), run.after)
}

// What a processed action recorded of its result.
export function metadataOf(action: GameAction): unknown {
    return 'metadata' in action ? action.metadata : undefined
}

export function hydrated(state: ColoradoMidlandGameState): HydratedColoradoMidlandGameState {
    return new HydratedColoradoMidlandGameState(structuredClone(state))
}

export function validActions(state: HydratedColoradoMidlandGameState, playerId: string): string[] {
    return engine.getValidActionTypesForPlayer(
        createGame(state.players.length),
        state.dehydrate(),
        playerId
    )
}
