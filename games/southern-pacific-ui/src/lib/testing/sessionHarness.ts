import { flushSync } from 'svelte'
import {
    ActionSource,
    GameEngine,
    GameStorage,
    PlayerStatus,
    assertExists,
    type Game,
    type GameAction,
    type GameState,
    type HydratedGameState
} from '@tabletop/common'
import {
    BridgedContext,
    GameSession,
    createHarnessAppContext,
    type GameUiDefinition,
    type HarnessAppContext
} from '@tabletop/frontend-components'
import {
    ActionType,
    Definition,
    HydratedSpGameState,
    MachineState,
    RailroadId,
    SpRuntime,
    type SpGameState
} from '@tabletop/southern-pacific'
import { UiDefinition } from '$lib/definitions/definition.js'
import { SpUiRuntime } from '$lib/definitions/runtime.js'
import { SpGameSession } from '$lib/model/session.svelte.js'

const HARNESS_DEFINITION: GameUiDefinition<GameState, HydratedGameState> = {
    info: UiDefinition.info,
    async runtime() {
        return {
            ...SpRuntime,
            sessionClass: GameSession,
            colorizer: SpUiRuntime.colorizer,
            gameUI: {
                load: async () => {
                    throw Error('The session harness does not render a table')
                },
                mount: () => {
                    throw Error('The session harness does not render a table')
                }
            }
        }
    }
}

const engine = new GameEngine(SpRuntime)
const open: SpGameSession[] = []

export const SEATS = ['Dana', 'Rhys', 'Ann', 'Tovah', 'Imre'] as const
export type Seat = (typeof SEATS)[number]

export function seatId(name: Seat): string {
    return name.toLowerCase()
}

function createGame(count: number): Game {
    return {
        ...SpRuntime.initializer.initializeGame(
            {
                id: 'southern-pacific-session',
                typeId: Definition.info.id,
                ownerId: 'owner',
                config: {},
                players: SEATS.slice(0, count).map((name) => ({
                    id: seatId(name),
                    name,
                    isHuman: true,
                    status: PlayerStatus.Joined
                }))
            },
            Definition
        ),
        hotseat: true
    }
}

export type PlayedTable = { state: SpGameState; actions: GameAction[]; game: Game }

type ActionFields = Record<string, unknown> & { type: ActionType }

// A hotseat game seated Dana, Rhys, Ann, Tovah (and Imre), Dana opening the first auction, so
// the seat on screen is the one the state puts on the clock.
export function startTable(count = 4): PlayedTable {
    const game = createGame(count)
    const { initialState } = engine.startGame(game, {
        masterSeed: '0123456789abcdef0123456789abcdef',
        startingPositions: { playerIds: SEATS.slice(0, count).map(seatId) }
    })
    return { state: initialState, actions: [], game }
}

export function onTheClock(table: PlayedTable): string {
    const [playerId] = table.state.activePlayerIds
    assertExists(playerId, `No player is on the clock in ${table.state.machineState}`)
    return playerId
}

// Runs an action through the engine, keeping what it processed for the session's history.
export function played(table: PlayedTable, action: GameAction): PlayedTable {
    const result = engine.executeAction({
        action: { ...action, id: `a-${table.state.actionCount}` },
        state: table.state,
        game: table.game
    })
    return {
        ...table,
        state: result.updatedState,
        actions: [...table.actions, ...result.processedActions]
    }
}

// The player on the clock takes the action.
export function act(table: PlayedTable, fields: ActionFields): PlayedTable {
    return played(table, {
        id: '',
        gameId: table.state.gameId,
        source: ActionSource.User,
        playerId: onTheClock(table),
        ...fields
    })
}

export function hydrated(table: PlayedTable): HydratedSpGameState {
    return new HydratedSpGameState(structuredClone(table.state))
}

// Changes the state in place of moves that would reach it, for positions deep in a game.
export function edited(
    table: PlayedTable,
    change: (state: HydratedSpGameState) => void
): PlayedTable {
    const state = hydrated(table)
    change(state)
    return { ...table, state: state.dehydrate() }
}

// Who wins each initial auction, at what price, and the home link they build for free.
export type InitialSale = { railroadId: RailroadId; winner: Seat; price: number; linkId: string }

// Tovah takes the SP and the SLSF, Dana the T&P, Rhys the MP and the GH&H, Ann the MKT. Dana,
// Rhys, Ann and Tovah then hold $15, $15, $5 and $6.
export const OPENING: readonly InitialSale[] = [
    { railroadId: RailroadId.SP, winner: 'Tovah', price: 16, linkId: 'beaumont~houston' },
    { railroadId: RailroadId.TP, winner: 'Dana', price: 10, linkId: 'marshall~tyler' },
    { railroadId: RailroadId.MP, winner: 'Rhys', price: 8, linkId: 'paris~texarkana' },
    { railroadId: RailroadId.MKT, winner: 'Ann', price: 20, linkId: 'mcalester~oklahoma-city' },
    { railroadId: RailroadId.SLSF, winner: 'Tovah', price: 3, linkId: 'fort-smith~tulsa' },
    { railroadId: RailroadId.GHH, winner: 'Rhys', price: 2, linkId: 'galveston~houston' }
]

// Plays one initial auction: the winner bids the price, the opener opens at $0 when someone else
// wins, and everyone else passes; then the winner builds the free link when there is a choice.
export function playInitialAuction(table: PlayedTable, sale: InitialSale): PlayedTable {
    let next = table
    let winnerBid = false
    while (next.state.machineState === MachineState.InitialAuction) {
        const auction = next.state.auction
        assertExists(auction, 'An initial auction is open')
        if (onTheClock(next) === seatId(sale.winner) && !winnerBid) {
            next = act(next, { type: ActionType.PlaceBid, amount: sale.price })
            winnerBid = true
        } else if (auction.bidding.highBid === undefined) {
            next = act(next, { type: ActionType.PlaceBid, amount: 0 })
        } else {
            next = act(next, { type: ActionType.PassBid })
        }
    }
    if (next.state.machineState === MachineState.FreeBuild) {
        next = act(next, {
            type: ActionType.BuildTrack,
            railroadId: sale.railroadId,
            linkId: sale.linkId
        })
    }
    return next
}

// A four-seat table at the start of the first round: the SP's President, Tovah, is to offer
// stock.
export function firstRound(): PlayedTable {
    return OPENING.reduce(playInitialAuction, startTable(4))
}

// Hands the turn to a player as play does: the current turn ends and theirs begins with the next
// action.
function giveTurn(state: HydratedSpGameState, playerId: string) {
    const current = state.turnManager.series.findLast((turn) => turn.end === undefined)
    if (current !== undefined) {
        current.end = state.actionCount
        state.turnManager.turnCounts[current.playerId] += 1
    }
    state.turnManager.series.push({ type: 'turn', playerId, start: state.actionCount })
    state.activePlayerIds = [playerId]
}

// A railroad at a step of its operation, run by its President in their turn.
export function operateAt(
    state: HydratedSpGameState,
    railroadId: RailroadId,
    machineState: MachineState.BuildingTrack | MachineState.PayingDividends
) {
    state.auction = undefined
    state.operation = { railroadId, built: 0, bought: 0 }
    state.machineState = machineState
    giveTurn(state, state.presidentId(railroadId))
}

// The Bull Market's offers under way: the card's holder given, and the offerer in their turn.
export function offeringBullShares(holder: Seat, offerer: Seat): PlayedTable {
    return edited(firstRound(), (state) => {
        state.auction = undefined
        state.operation = undefined
        state.machineState = MachineState.BullMarketOffer
        state.bullMarketHolderId = seatId(holder)
        giveTurn(state, seatId(offerer))
    })
}

// The rulebook's Build/Buy position on the provisional map: the MKT (President Ann, $20 in its
// treasury) runs McAlester–Oklahoma City–Acme, and the MP (President Rhys) runs
// Texarkana–Paris–McAlester.
export function mktBuilding(): PlayedTable {
    return edited(firstRound(), (state) => {
        state.links.push(
            { linkId: 'acme~oklahoma-city', railroadId: RailroadId.MKT },
            { linkId: 'mcalester~paris', railroadId: RailroadId.MP }
        )
        operateAt(state, RailroadId.MKT, MachineState.BuildingTrack)
    })
}

// Opens the table once its first state is on show, so the session is ready for the seat's input.
export async function openSessionOn(table: PlayedTable): Promise<SpGameSession> {
    return openSession(table, createHarnessAppContext(HARNESS_DEFINITION))
}

export type HeldSaves = {
    session: SpGameSession
    // Lets the saves held so far land, and every later one with them.
    release: () => void
}

// Opens the table as a local game whose saves stay in flight until released, as on a slow
// connection: the session stays busy from an action until its save lands.
export async function openSessionHoldingSaves(table: PlayedTable): Promise<HeldSaves> {
    const appContext = createHarnessAppContext(HARNESS_DEFINITION)
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    appContext.gameService.saveGameLocally = () => held
    const session = await openSession(
        { ...table, game: { ...table.game, storage: GameStorage.Local } },
        appContext
    )
    return { session, release }
}

async function openSession(
    table: PlayedTable,
    appContext: HarnessAppContext
): Promise<SpGameSession> {
    const bridgedContext = new BridgedContext({
        authorizationService: appContext.authorizationService,
        gameService: appContext.gameService,
        chatService: appContext.chatService,
        gameId: table.game.id
    })
    const session = new SpGameSession({
        gameService: appContext.gameService,
        bridgedContext,
        notificationService: appContext.notificationService,
        chatService: appContext.chatService,
        api: appContext.api,
        runtime: SpUiRuntime,
        game: table.game,
        state: table.state,
        actions: table.actions
    })
    open.push(session)
    flushSync()
    await session.waitForVisibleTransitionSettled()
    return session
}

export function disposeSessions(): void {
    for (const session of open.splice(0)) session.dispose()
}
