import { flushSync } from 'svelte'
import { afterAll, beforeAll } from 'vitest'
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
    GulfMobileOhioRuntime,
    HydratedGulfMobileOhioGameState,
    MachineState,
    boardMap,
    type GulfMobileOhioGameState,
    type MapId
} from '@tabletop/gulf-mobile-ohio'
import { largeFixtureBoardFor, playMapsOn } from '@tabletop/gulf-mobile-ohio/testing'
import { UiDefinition } from '$lib/definitions/definition.js'
import { GulfMobileOhioUiRuntime } from '$lib/definitions/runtime.js'
import { GulfMobileOhioGameSession } from '$lib/model/session.svelte.js'

// The session harness, after Colorado Midland's: games run through the real engine on the large
// test board, opened as local hotseat games whose saves go nowhere.

const HARNESS_DEFINITION: GameUiDefinition<GameState, HydratedGameState> = {
    info: UiDefinition.info,
    async runtime() {
        return {
            ...GulfMobileOhioRuntime,
            sessionClass: GameSession,
            colorizer: GulfMobileOhioUiRuntime.colorizer,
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

const engine = new GameEngine(GulfMobileOhioRuntime)
const open: GulfMobileOhioGameSession[] = []

export const SEATS = ['Dana', 'Rhys', 'Ann', 'Tovah', 'Imre'] as const

export type SeatName = (typeof SEATS)[number]

export function seatId(name: SeatName): string {
    return name.toLowerCase()
}

// The real maps' hex tables are not transcribed yet, so the spec file plays the Southern US on the
// large test board, and puts every map back on its own board after its specs.
export function useLargeBoard(): void {
    beforeAll(() => playMapsOn(largeFixtureBoardFor))
    afterAll(() => playMapsOn(boardMap))
}

function createGame(count: number, mapId: MapId): Game {
    return {
        ...GulfMobileOhioRuntime.initializer.initializeGame(
            {
                id: 'gulf-mobile-ohio-session',
                typeId: Definition.info.id,
                ownerId: 'owner',
                seed: 11,
                config: { map: mapId },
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

export type PlayedTable = { state: GulfMobileOhioGameState; actions: GameAction[]; game: Game }

export type ActionFields = Record<string, unknown> & { type: ActionType }

// A hotseat game with the seats in turn order as listed, Dana first, on the Southern US unless
// another map is named.
export function startTable(count = 4, mapId: MapId = 'south'): PlayedTable {
    const game = createGame(count, mapId)
    const { initialState } = engine.startGame(game, {
        masterSeed: '0123456789abcdef0123456789abcdef',
        startingPositions: { playerIds: SEATS.slice(0, count).map(seatId) }
    })
    return { state: initialState, actions: [], game }
}

// The seat on the clock: the bidder or builder, else the turn's player.
export function onTheClock(table: PlayedTable): string {
    const playerId =
        table.state.activePlayerIds[0] ?? hydrated(table).turnManager.currentTurn()?.playerId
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

// The players on the clock take the actions, one after another.
export function actAll(table: PlayedTable, fields: readonly ActionFields[]): PlayedTable {
    return fields.reduce(act, table)
}

export function hydrated(table: PlayedTable): HydratedGulfMobileOhioGameState {
    return new HydratedGulfMobileOhioGameState(structuredClone(table.state))
}

// Every seat after the opener drops out of the auction under way.
export function othersDropOut(table: PlayedTable): PlayedTable {
    let next = table
    while (next.state.machineState === MachineState.Bidding) {
        next = act(next, { type: ActionType.DropOut })
    }
    return next
}

// Opens the table as a local game once its first state is on show, so the session is ready for
// the seat's input; its actions run through the real engine and nothing is written to browser
// storage.
export async function openSessionOn(table: PlayedTable): Promise<GulfMobileOhioGameSession> {
    const appContext = createHarnessAppContext(HARNESS_DEFINITION)
    appContext.gameService.saveGameLocally = async () => undefined
    return openSession(
        { ...table, game: { ...table.game, storage: GameStorage.Local } },
        appContext
    )
}

export type HeldSaves = {
    session: GulfMobileOhioGameSession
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
): Promise<GulfMobileOhioGameSession> {
    const bridgedContext = new BridgedContext({
        authorizationService: appContext.authorizationService,
        gameService: appContext.gameService,
        chatService: appContext.chatService,
        gameId: table.game.id
    })
    const session = new GulfMobileOhioGameSession({
        gameService: appContext.gameService,
        bridgedContext,
        notificationService: appContext.notificationService,
        chatService: appContext.chatService,
        api: appContext.api,
        runtime: GulfMobileOhioUiRuntime,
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
