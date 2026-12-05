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
    ColoradoMidlandRuntime,
    Definition,
    HydratedColoradoMidlandGameState,
    MachineState,
    coloradoBoard,
    districtsHeld,
    legalPlacements,
    type ColoradoMidlandGameState
} from '@tabletop/colorado-midland'
import { UiDefinition } from '$lib/definitions/definition.js'
import { ColoradoMidlandUiRuntime } from '$lib/definitions/runtime.js'
import { ColoradoMidlandGameSession } from '$lib/model/session.svelte.js'

const HARNESS_DEFINITION: GameUiDefinition<GameState, HydratedGameState> = {
    info: UiDefinition.info,
    async runtime() {
        return {
            ...ColoradoMidlandRuntime,
            sessionClass: GameSession,
            colorizer: ColoradoMidlandUiRuntime.colorizer,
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

const engine = new GameEngine(ColoradoMidlandRuntime)
const open: ColoradoMidlandGameSession[] = []

export const SEATS = ['Dana', 'Rhys', 'Ann', 'Tovah', 'Imre'] as const

export type SeatName = (typeof SEATS)[number]

export function seatId(name: SeatName): string {
    return name.toLowerCase()
}

function createGame(count: number): Game {
    return {
        ...ColoradoMidlandRuntime.initializer.initializeGame(
            {
                id: 'colorado-midland-session',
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

export type PlayedTable = { state: ColoradoMidlandGameState; actions: GameAction[]; game: Game }

export type ActionFields = Record<string, unknown> & { type: ActionType }

// A hotseat game with the seats in turn order as listed, Dana the First Player, so the seat on
// screen is the one the state puts on the clock.
export function startTable(count = 4): PlayedTable {
    const game = createGame(count)
    const { initialState } = engine.startGame(game, {
        masterSeed: '0123456789abcdef0123456789abcdef',
        startingPositions: { playerIds: SEATS.slice(0, count).map(seatId) }
    })
    return { state: initialState, actions: [], game }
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

export function hydrated(table: PlayedTable): HydratedColoradoMidlandGameState {
    return new HydratedColoradoMidlandGameState(structuredClone(table.state))
}

// Changes the state in place of moves that would reach it, for positions deep in a game.
export function edited(
    table: PlayedTable,
    change: (state: HydratedColoradoMidlandGameState) => void
): PlayedTable {
    const state = hydrated(table)
    change(state)
    return { ...table, state: state.dehydrate() }
}

// Dana starts Blue in Denver, and every seat places its highest-valued claim in turn until the
// Mine Track is full: the first round's opening, Dana to choose an action.
export function setUpTable(count = 4): PlayedTable {
    let table = act(startTable(count), {
        type: ActionType.ChooseFirstRailroad,
        railroadId: 'railroad.blue'
    })
    while (table.state.machineState === MachineState.FillingMineTrack) {
        const holdings = hydrated(table).getPlayerState(onTheClock(table)).holdings
        const [districtId] = districtsHeld(holdings)
        assertExists(districtId, 'Every seat holds claims in setup')
        table = act(table, { type: ActionType.PlaceClaim, districtId })
    }
    return table
}

// Each seat builds its five points at the cheapest hexes, declining any takeover and finishing
// when nothing fits, until the round's mines are scored and closed: the first refill is next.
export function playRound(table: PlayedTable): PlayedTable {
    let played = table
    while (played.state.machineState !== MachineState.ReplacingMines) {
        const state = hydrated(played)
        const valid = engine.getValidActionTypesForPlayer(
            played.game,
            played.state,
            onTheClock(played)
        )
        if (valid.includes(ActionType.Build)) {
            played = act(played, { type: ActionType.Build })
        } else if (valid.includes(ActionType.DeclineTakeover)) {
            played = act(played, { type: ActionType.DeclineTakeover })
        } else if (valid.includes(ActionType.FinishBuild)) {
            played = act(played, { type: ActionType.FinishBuild })
        } else {
            const placements = legalPlacements(
                coloradoBoard(),
                state,
                state.building?.pointsLeft ?? 0
            )
            const cheapest = Math.min(...placements.map((placement) => placement.cost))
            const placement = placements.find((candidate) => candidate.cost === cheapest)
            assertExists(placement, 'A Build with nothing to place')
            played = act(played, {
                type: ActionType.BuildTrack,
                railroadId: placement.railroadId,
                hexId: placement.hexId
            })
        }
    }
    return played
}

// Each refill places the refilling seat's highest-valued claim, until the next round opens or
// the game ends.
export function refillAll(table: PlayedTable): PlayedTable {
    let played = table
    while (played.state.machineState === MachineState.ReplacingMines) {
        const holdings = hydrated(played).getPlayerState(onTheClock(played)).holdings
        const [districtId] = districtsHeld(holdings)
        assertExists(districtId, 'A refilling seat holds claims')
        played = act(played, { type: ActionType.PlaceClaim, districtId })
    }
    return played
}

// Opens the table as a local game once its first state is on show, so the session is ready for
// the seat's input; its actions run through the real engine and nothing is written to browser
// storage.
export async function openSessionOn(table: PlayedTable): Promise<ColoradoMidlandGameSession> {
    const appContext = createHarnessAppContext(HARNESS_DEFINITION)
    appContext.gameService.saveGameLocally = async () => undefined
    return openSession(
        { ...table, game: { ...table.game, storage: GameStorage.Local } },
        appContext
    )
}

export type HeldSaves = {
    session: ColoradoMidlandGameSession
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
): Promise<ColoradoMidlandGameSession> {
    const bridgedContext = new BridgedContext({
        authorizationService: appContext.authorizationService,
        gameService: appContext.gameService,
        chatService: appContext.chatService,
        gameId: table.game.id
    })
    const session = new ColoradoMidlandGameSession({
        gameService: appContext.gameService,
        bridgedContext,
        notificationService: appContext.notificationService,
        chatService: appContext.chatService,
        api: appContext.api,
        runtime: ColoradoMidlandUiRuntime,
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
