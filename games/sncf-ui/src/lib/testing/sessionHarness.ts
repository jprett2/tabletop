import { flushSync } from 'svelte'
import {
    ActionSource,
    GameEngine,
    GameStorage,
    PlayerStatus,
    Visibility,
    assertExists,
    type Game,
    type GameAction,
    type GameState,
    type Color,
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
    HydratedSncfGameState,
    SncfRuntime,
    type MapId,
    type SncfProjectedState
} from '@tabletop/sncf'
import { UiDefinition } from '$lib/definitions/definition.js'
import { SncfUiRuntime } from '$lib/definitions/runtime.js'
import { SncfGameSession } from '$lib/model/session.svelte.js'

// The harness behind the session specs. The engine plays on its fixture maps here (the specs'
// Vite config resolves the board registry to the fixture one), so every table below is the
// fixture France or Germany.

const HARNESS_DEFINITION: GameUiDefinition<GameState, HydratedGameState> = {
    info: UiDefinition.info,
    async runtime() {
        return {
            ...SncfRuntime,
            sessionClass: GameSession,
            colorizer: SncfUiRuntime.colorizer,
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

const engine = new GameEngine(SncfRuntime)
const open: SncfGameSession[] = []

export const SEATS = ['Dana', 'Rhys', 'Ann', 'Tovah', 'Imre', 'Bea'] as const

export type SeatName = (typeof SEATS)[number]

export function seatId(name: SeatName): string {
    return name.toLowerCase()
}

function createGame(count: number, mapId: MapId): Game {
    return {
        ...SncfRuntime.initializer.initializeGame(
            {
                id: 'sncf-session',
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

export type PlayedTable = { state: SncfProjectedState; actions: GameAction[]; game: Game }

export type ActionFields = Record<string, unknown> & { type: ActionType }

// A hotseat game with the seats in turn order as listed, Dana holding the Locomotive, so the seat
// on screen is the one the state puts on the clock.
export function startTable(count = 4, mapId: MapId = 'map.fr'): PlayedTable {
    const game = createGame(count, mapId)
    const { initialState, startedGame } = engine.startGame(game, {
        masterSeed: '0123456789abcdef0123456789abcdef',
        startingPositions: { playerIds: SEATS.slice(0, count).map(seatId) }
    })
    return { state: initialState, actions: [], game: { ...startedGame, hotseat: true } }
}

export function onTheClock(table: PlayedTable): string {
    const playerId =
        hydrated(table).turnManager.currentTurn()?.playerId ?? table.state.activePlayerIds[0]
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

export function hydrated(table: PlayedTable): HydratedSncfGameState {
    return new HydratedSncfGameState(structuredClone(table.state))
}

// Changes the state in place of moves that would reach it, for positions deep in a game.
export function edited(
    table: PlayedTable,
    change: (state: HydratedSncfGameState) => void
): PlayedTable {
    const state = hydrated(table)
    change(state)
    return { ...table, state: state.dehydrate() }
}

// Opens the table as a local hotseat game once its first state is on show, so the session is
// ready for the seat's input; its actions run through the real engine and nothing is written to
// browser storage.
export async function openSessionOn(table: PlayedTable): Promise<SncfGameSession> {
    const appContext = createHarnessAppContext(HARNESS_DEFINITION)
    appContext.gameService.saveGameLocally = async () => undefined
    return openSession(
        { ...table, game: { ...table.game, storage: GameStorage.Local } },
        appContext,
        undefined
    )
}

export type HeldSaves = {
    session: SncfGameSession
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
        appContext,
        undefined
    )
    return { session, release }
}

// What one seat's client is given of the table: the state and history projected to that seat, as
// the host sends them in a protected game, so every other seat's holdings are left out.
export function seatViewOf(table: PlayedTable, playerId: string): PlayedTable {
    const perspective = { kind: 'player', playerId } as const
    const history = Visibility.projectActionHistory({
        visibility: SncfRuntime.visibility,
        perspective,
        game: table.game,
        currentState: table.state,
        actions: table.actions
    })
    return {
        game: { ...table.game, protectedInformation: true, hotseat: false },
        state: history.currentState,
        actions: [...history.actions]
    }
}

// Opens a seat's own projected view of the table, its session the seat's.
export async function openSeatView(table: PlayedTable, playerId: string): Promise<SncfGameSession> {
    const appContext = createHarnessAppContext(HARNESS_DEFINITION)
    appContext.gameService.saveGameLocally = async () => undefined
    return openSession(seatViewOf(table, playerId), appContext, { kind: 'player', playerId })
}

// Opens the table for a signed-in player of a seat whose site preferences ask for the given
// colours first, as a networked game shows it to them.
export async function openAsPlayerPreferring(
    table: PlayedTable,
    playerId: string,
    preferredColors: Color[]
): Promise<SncfGameSession> {
    const appContext = createHarnessAppContext(HARNESS_DEFINITION)
    appContext.gameService.saveGameLocally = async () => undefined
    const user = appContext.authorizationService.getSessionUser()
    assertExists(user, 'The harness signs a user in')
    appContext.authorizationService.getSessionUser = () => ({
        ...user,
        preferences: {
            preventWebNotificationPrompt: true,
            ...user.preferences,
            preferredColorsEnabled: true,
            preferredColors
        }
    })
    const game: Game = {
        ...table.game,
        hotseat: false,
        storage: GameStorage.Local,
        players: table.game.players.map((player) =>
            player.id === playerId ? { ...player, userId: user.id } : player
        )
    }
    return openSession({ ...table, game }, appContext, undefined)
}

async function openSession(
    table: PlayedTable,
    appContext: HarnessAppContext,
    hostPerspective: Visibility.Perspective | undefined
): Promise<SncfGameSession> {
    const bridgedContext = new BridgedContext({
        authorizationService: appContext.authorizationService,
        gameService: appContext.gameService,
        chatService: appContext.chatService,
        gameId: table.game.id
    })
    const session = new SncfGameSession({
        gameService: appContext.gameService,
        bridgedContext,
        notificationService: appContext.notificationService,
        chatService: appContext.chatService,
        api: appContext.api,
        runtime: SncfUiRuntime,
        game: table.game,
        state: table.state,
        actions: table.actions,
        hostPerspective
    })
    open.push(session)
    flushSync()
    await session.waitForVisibleTransitionSettled()
    return session
}

export function disposeSessions(): void {
    for (const session of open.splice(0)) session.dispose()
}
