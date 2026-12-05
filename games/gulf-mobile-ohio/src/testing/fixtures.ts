import {
    ActionSource,
    GameEngine,
    PlayerStatus,
    assertExists,
    type Game,
    type GameAction
} from '@tabletop/common'
import type { BoardMap } from '../data/boardMap.js'
import { boardMap } from '../data/boardMaps.js'
import type { RailroadColour } from '../data/colours.js'
import type { CityId, RailroadId } from '../data/ids.js'
import type { MapId } from '../data/maps.js'
import { ActionType } from '../definition/actions.js'
import { Definition } from '../definition/definition.js'
import { GulfMobileOhioHydrator } from '../definition/hydrator.js'
import { GulfMobileOhioRuntime } from '../definition/runtime.js'
import { MachineState } from '../definition/states.js'
import {
    HydratedGulfMobileOhioGameState,
    type BoardPosition,
    type Building,
    type GulfMobileOhioGameState,
    type RailroadState,
    type RailroadStates,
    type ShareKind,
    type ShareStates,
    type Track
} from '../model/gameState.js'
import { openShareAuction } from '../rules/auction.js'
import { FIXTURE_BOARD } from './fixtureMap.js'

// The real maps' hex tables are not transcribed yet, so specs play the Southern US on the test
// fixture's board; France and Germany keep their own.
export function fixtureBoardFor(mapId: MapId): BoardMap {
    return mapId === 'south' ? FIXTURE_BOARD : boardMap(mapId)
}

export const fixtureRuntime = {
    ...GulfMobileOhioRuntime,
    hydrator: new GulfMobileOhioHydrator(fixtureBoardFor)
}

export const engine = new GameEngine(fixtureRuntime)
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

export function createGame(playerCount: number, mapId?: MapId, seed = 11): Game {
    return GulfMobileOhioRuntime.initializer.initializeGame(
        {
            id: 'gulf-mobile-ohio-test',
            typeId: Definition.info.id,
            ownerId: 'owner',
            seed,
            config: mapId === undefined ? {} : { map: mapId },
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

// A chartered railroad of the colour, with its home city once chosen.
export function chartered(colour: RailroadColour, homeCityId?: CityId): RailroadState {
    return homeCityId === undefined
        ? { status: 'chartered', colour }
        : { status: 'chartered', colour, homeCityId }
}

// A position on the board for the rule helpers: the railroads named and the track laid.
export function boardPosition(railroads: RailroadStates, track: Track = {}): BoardPosition {
    return { railroads, track }
}

// The seats in turn order as listed: Dana first.
export function freshState(playerCount = 4, mapId?: MapId): HydratedGulfMobileOhioGameState {
    const game = createGame(playerCount, mapId)
    const { initialState } = engine.startGame(game, {
        masterSeed,
        startingPositions: { playerIds: seatIds(playerCount) }
    })
    return hydrated(initialState)
}

export function hydrated(state: GulfMobileOhioGameState): HydratedGulfMobileOhioGameState {
    return fixtureRuntime.hydrator.hydrateState(structuredClone(state))
}

export type StateRecipe = {
    playerCount?: number
    // The Southern US, on the fixture's board, when absent.
    mapId?: MapId
    // ChoosingAction when absent.
    machineState?: MachineState
    // The first in turn order when absent.
    turnPlayerId?: string
    track?: Track
    // Laid over setup's railroads and shares.
    railroads?: RailroadStates
    shares?: ShareStates
    cash?: Record<string, number>
    vp?: Record<string, number>
    // A share put up by the turn player, bidding not yet opened.
    auction?: { railroadId: RailroadId; share: ShareKind }
    building?: Building
    saleMarker?: number
    consecutivePasses?: number
    // Not forced when absent: a recipe sets up a game already under way.
    firstCharterForced?: boolean
    extraStarterId?: RailroadId
}

// A game under way on the fixture's board, as the recipe says, its turn player holding the only
// open turn.
export function stateAt(recipe: StateRecipe = {}): HydratedGulfMobileOhioGameState {
    const state = freshState(recipe.playerCount ?? 4, recipe.mapId ?? 'south')
    const turnPlayerId = recipe.turnPlayerId ?? state.turnManager.turnOrder[0]
    assertExists(turnPlayerId, 'A fixture needs players')

    state.machineState = recipe.machineState ?? MachineState.ChoosingAction
    state.turnManager.series = []
    state.turnManager.startTurn(turnPlayerId, state.actionCount)
    state.activePlayerIds = [turnPlayerId]

    state.track = structuredClone(recipe.track ?? {})
    state.railroads = { ...state.railroads, ...structuredClone(recipe.railroads ?? {}) }
    state.shares = { ...state.shares, ...structuredClone(recipe.shares ?? {}) }
    for (const player of state.players) {
        player.cash = recipe.cash?.[player.playerId] ?? player.cash
        player.vp = recipe.vp?.[player.playerId] ?? 0
    }
    if (recipe.auction) {
        openShareAuction(state, { ...recipe.auction, openerId: turnPlayerId })
    }
    if (recipe.building) {
        state.building = { ...recipe.building }
        state.activePlayerIds = [recipe.building.playerId]
    }
    state.saleMarker = recipe.saleMarker ?? 0
    state.consecutivePasses = recipe.consecutivePasses ?? 0
    state.firstCharterForced = recipe.firstCharterForced ?? false
    state.extraStarterId = recipe.extraStarterId
    return hydrated(state.dehydrate())
}

export type UserInput = Omit<GameAction, 'id' | 'gameId' | 'source'> & Record<string, unknown>

export type ActionRun = {
    before: GulfMobileOhioGameState
    after: GulfMobileOhioGameState
    processed: GameAction[]
}

// Runs one user action and its whole cascade through the engine.
export function runAction(state: HydratedGulfMobileOhioGameState, input: UserInput): ActionRun {
    const before = state.dehydrate()
    const action = {
        id: `a${before.actionCount}`,
        gameId: before.gameId,
        source: ActionSource.User,
        ...input
    }
    const result = engine.executeCanonicalAction({
        game: createGame(state.players.length, state.mapId),
        state: before,
        action
    })
    return { before, after: result.updatedState, processed: result.processedActions }
}

// Runs user actions one after another, each on the state the last left.
export function runActions(
    state: HydratedGulfMobileOhioGameState,
    inputs: readonly UserInput[]
): ActionRun[] {
    const runs: ActionRun[] = []
    let current = state
    for (const input of inputs) {
        const run = runAction(current, input)
        runs.push(run)
        current = hydrated(run.after)
    }
    return runs
}

// Dana, whose turn it is, charters the railroad and wins it alone at the price, the other seats
// dropping out in turn.
export function winCharter(
    railroadId: RailroadId,
    price: number,
    recipe: StateRecipe = {}
): ActionRun[] {
    const state = stateAt(recipe)
    const others = state.turnManager.turnOrder.filter((playerId) => playerId !== 'dana')
    return runActions(state, [
        { type: ActionType.CharterRailroad, playerId: 'dana', railroadId },
        { type: ActionType.PlaceBid, playerId: 'dana', amount: price },
        ...others.map((playerId) => ({ type: ActionType.DropOut, playerId }))
    ])
}

export function lastRun(runs: readonly ActionRun[]): ActionRun {
    const last = runs.at(-1)
    assertExists(last, 'No action was run')
    return last
}

export function afterAll(runs: readonly ActionRun[]): HydratedGulfMobileOhioGameState {
    const last = runs.at(-1)
    assertExists(last, 'No action was run')
    return hydrated(last.after)
}

export function undoRun(run: ActionRun): GulfMobileOhioGameState {
    return run.processed
        .toReversed()
        .reduce((state, action) => engine.undoProcessedAction({ state, action }), run.after)
}

// What a processed action recorded of its result.
export function metadataOf(action: GameAction | undefined): unknown {
    return action !== undefined && 'metadata' in action ? action.metadata : undefined
}

// The types of the actions a run processed, the user's first, then the game's own.
export function typesOf(run: ActionRun): string[] {
    return run.processed.map((action) => action.type)
}

export function validActions(state: HydratedGulfMobileOhioGameState, playerId: string): string[] {
    return engine.getValidActionTypesForPlayer(
        createGame(state.players.length, state.mapId),
        state.dehydrate(),
        playerId
    )
}
