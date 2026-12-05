import { flushSync } from 'svelte'
import {
    ActionSource,
    Color,
    GameEngine,
    GameStorage,
    PlayerStatus,
    Role,
    UserStatus,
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
    BALKAN_MAP,
    BalkanRailwaysRuntime,
    Definition,
    HydratedBalkanRailwaysGameState,
    type BalkanRailwaysGameState,
    type HexId
} from '@tabletop/balkan-railways'
import { UiDefinition } from '$lib/definitions/definition.js'
import { BalkanRailwaysUiRuntime } from '$lib/definitions/runtime.js'
import { BalkanRailwaysGameSession } from '$lib/model/session.svelte.js'

const HARNESS_DEFINITION: GameUiDefinition<GameState, HydratedGameState> = {
    info: UiDefinition.info,
    async runtime() {
        return {
            ...BalkanRailwaysRuntime,
            sessionClass: GameSession,
            colorizer: BalkanRailwaysUiRuntime.colorizer,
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

const engine = new GameEngine(BalkanRailwaysRuntime)
const open: BalkanRailwaysGameSession[] = []

export const SEATS = ['Dana', 'Rhys', 'Ann', 'Tovah', 'Imre'] as const

export type SeatName = (typeof SEATS)[number]

export function seatId(name: SeatName): string {
    return name.toLowerCase()
}

function createGame(count: number): Game {
    return {
        ...BalkanRailwaysRuntime.initializer.initializeGame(
            {
                id: 'balkan-railways-session',
                typeId: Definition.info.id,
                ownerId: 'owner',
                seed: 11,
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

export type PlayedTable = { state: BalkanRailwaysGameState; actions: GameAction[]; game: Game }

export type ActionFields = Record<string, unknown> & { type: ActionType }

// A hotseat game with the seats in turn order as listed, Dana first, so the seat on screen is
// the one the state puts on the clock.
export function startTable(count = 4): PlayedTable {
    const game = createGame(count)
    const { initialState } = engine.startGame(game, {
        masterSeed: '0123456789abcdef0123456789abcdef',
        startingPositions: { playerIds: SEATS.slice(0, count).map(seatId) }
    })
    return { state: initialState, actions: [], game }
}

export function hydrated(table: PlayedTable): HydratedBalkanRailwaysGameState {
    return new HydratedBalkanRailwaysGameState(structuredClone(table.state))
}

export function onTheClock(table: PlayedTable): string {
    const playerId = hydrated(table).turnManager.currentTurn()?.playerId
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

// Changes the state in place of moves that would reach it, for positions deep in a game.
export function edited(
    table: PlayedTable,
    change: (state: HydratedBalkanRailwaysGameState) => void
): PlayedTable {
    const state = hydrated(table)
    change(state)
    return { ...table, state: state.dehydrate() }
}

// Hexes of the provisional board the specs build on; they move with it.
export const HEX = {
    trieste: 'hex.3-1',
    ljubljana: 'hex.3-3',
    plainLjubljanaZagreb: 'hex.3-5',
    zagreb: 'hex.3-7',
    plainEastOfZagreb: 'hex.3-9',
    sisak: 'hex.4-8',
    hillsBesideZagreb: 'hex.4-6',
    rijeka: 'hex.4-2',
    selce: 'hex.5-3',
    plainBesideApproach: 'hex.12-38',
    approach: 'hex.12-40'
} as const satisfies Record<string, HexId>

// The fewest hexes from a hex to the first that meets the goal, through plain, hills and cities,
// both ends included.
function pathFrom(from: HexId, isGoal: (hexId: HexId) => boolean): HexId[] {
    const cameFrom = new Map<HexId, HexId | undefined>([[from, undefined]])
    const queue: HexId[] = [from]
    for (const hexId of queue) {
        if (hexId !== from && isGoal(hexId)) {
            const path = [hexId]
            for (let previous = cameFrom.get(hexId); previous; previous = cameFrom.get(previous)) {
                path.unshift(previous)
            }
            return path
        }
        for (const next of BALKAN_MAP.adjacentHexIds(hexId)) {
            const open =
                BALKAN_MAP.rule(next).entry === 'any-build' && BALKAN_MAP.kind(next) !== 'mountain'
            if (!cameFrom.has(next) && open) {
                cameFrom.set(next, hexId)
                queue.push(next)
            }
        }
    }
    throw new Error(`No way on from ${from}`)
}

export function pathBetween(from: HexId, to: HexId): HexId[] {
    return pathFrom(from, (hexId) => hexId === to)
}

// The way from a hex to the city nearest it.
export function pathToNearestCity(from: HexId): HexId[] {
    return pathFrom(from, (hexId) => BALKAN_MAP.isUrban(hexId))
}

// Puts each listed player's cubes in the hexes, after every cube already on the board.
export function withTrack(
    table: PlayedTable,
    cubes: Record<string, readonly HexId[]>
): PlayedTable {
    return edited(table, (state) => {
        for (const [playerId, hexIds] of Object.entries(cubes)) {
            state.placeCubes(playerId, hexIds)
        }
    })
}

// Opens the table as a local game once its first state is on show, so the session is ready for
// the seat's input; its actions run through the real engine and nothing is written to browser
// storage.
export async function openSessionOn(table: PlayedTable): Promise<BalkanRailwaysGameSession> {
    const appContext = createHarnessAppContext(HARNESS_DEFINITION)
    appContext.gameService.saveGameLocally = async () => undefined
    return openSession(
        { ...table, game: { ...table.game, storage: GameStorage.Local } },
        appContext
    )
}

// Opens the table as an online game seen by Dana's own account, which prefers the given
// colours, so the session draws every seat in the colour that viewer sees.
export async function openSessionAsViewer(
    table: PlayedTable,
    preferredColors: Color[]
): Promise<BalkanRailwaysGameSession> {
    const appContext = createHarnessAppContext(HARNESS_DEFINITION)
    appContext.gameService.saveGameLocally = async () => undefined
    appContext.authorizationService.getSessionUser = () => ({
        id: VIEWER_ID,
        username: 'Dana',
        roles: [Role.User],
        status: UserStatus.Active,
        externalIds: [],
        preferences: {
            preventWebNotificationPrompt: false,
            preferredColorsEnabled: true,
            preferredColors,
            colorBlindPalette: false
        }
    })
    const players = table.game.players.map((player) =>
        player.id === seatId('Dana') ? { ...player, userId: VIEWER_ID } : player
    )
    return openSession(
        { ...table, game: { ...table.game, players, hotseat: false, storage: GameStorage.Local } },
        appContext
    )
}

const VIEWER_ID = 'viewer-dana'

export type HeldSaves = {
    session: BalkanRailwaysGameSession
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
): Promise<BalkanRailwaysGameSession> {
    const bridgedContext = new BridgedContext({
        authorizationService: appContext.authorizationService,
        gameService: appContext.gameService,
        chatService: appContext.chatService,
        gameId: table.game.id
    })
    const session = new BalkanRailwaysGameSession({
        gameService: appContext.gameService,
        bridgedContext,
        notificationService: appContext.notificationService,
        chatService: appContext.chatService,
        api: appContext.api,
        runtime: BalkanRailwaysUiRuntime,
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

// Waits for the session's own action to land and its state to show.
export async function settled(session: BalkanRailwaysGameSession): Promise<void> {
    flushSync()
    await session.waitForVisibleTransitionSettled()
    flushSync()
}
