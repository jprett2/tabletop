import { describe, expect, it } from 'vitest'
import { ActionSource, GameEngine, GameStatus, type Game, type GameAction } from '@tabletop/common'
import {
    BALKAN_MAP,
    BalkanRailwaysGameStateValidator,
    BalkanRailwaysRuntime,
    HydratedBalkanRailwaysGameState,
    MachineState,
    isBuildTrack,
    isChooseOrientExpressRoute,
    isEndGame,
    isEndTurn,
    railwaysOf,
    type BalkanRailwaysGameState
} from '@tabletop/balkan-railways'
import { SEATS } from '$lib/testing/sessionHarness.js'

type ScenarioFile = { game: Game; state: BalkanRailwaysGameState; actions: GameAction[] }

// Every scenario the harness offers, each JSON file in src/scenarios, read by Vite's glob rather
// than from the file system.
const files = import.meta.glob<ScenarioFile>('../../scenarios/*.json', {
    eager: true,
    import: 'default'
})
const scenarios = Object.entries(files).map(([path, file]): [string, ScenarioFile] => [
    path.replace(/^.*\//, '').replace(/\.json$/, ''),
    file
])

const engine = new GameEngine(BalkanRailwaysRuntime)

// What a replay must reproduce: everything the table shows.
function shown(state: BalkanRailwaysGameState) {
    return {
        machineState: state.machineState,
        activePlayerIds: state.activePlayerIds,
        players: state.players,
        turnOrder: state.turnManager.turnOrder,
        rounds: state.roundManager.series,
        track: state.track,
        buildLimit: state.buildLimit,
        builtThisTurn: state.builtThisTurn,
        cards: state.cards,
        out: state.out,
        orientExpress: state.orientExpress,
        result: state.result,
        winningPlayerIds: state.winningPlayerIds,
        actionCount: state.actionCount
    }
}

// A player's action as it was sent, without its place in the history; the engine works out its
// metadata again.
function asSent(action: GameAction): GameAction {
    const {
        index: _index,
        undoPatch: _undo,
        forwardPatch: _forward,
        createdAt: _created,
        ...sent
    } = action
    return sent
}

// The file writes dates as ISO strings; the engine takes them as dates.
function withDates(action: GameAction): GameAction {
    return action.createdAt === undefined
        ? action
        : { ...action, createdAt: new Date(action.createdAt) }
}

// Takes every action back to the start, checks it is the start the engine deals for the file's
// own game and seed, then plays the players' actions again through the engine, which adds the
// system actions itself.
function replayed({ game, state, actions }: ScenarioFile): BalkanRailwaysGameState {
    let start = structuredClone(state)
    for (const action of actions.toSorted((a, b) => (b.index ?? 0) - (a.index ?? 0))) {
        start = engine.undoProcessedAction({ action: withDates(action), state: start })
    }
    expect(start.actionCount).toBe(0)
    const { startedAt: _started, ...unstarted } = structuredClone(game)
    const { initialState } = engine.startGame(
        { ...unstarted, status: GameStatus.WaitingToStart },
        { masterSeed: start.masterSeed }
    )
    expect(shown(start)).toEqual(shown(initialState))
    let replay = start
    for (const action of actions.filter((one) => one.source === ActionSource.User)) {
        replay = engine.executeAction({ action: asSent(action), state: replay, game }).updatedState
    }
    return replay
}

function scenario(name: string): ScenarioFile {
    const file = files[`../../scenarios/${name}.json`]
    if (!file) throw Error(`No scenario ${name}`)
    return file
}

function hydrated(file: ScenarioFile) {
    return new HydratedBalkanRailwaysGameState(structuredClone(file.state))
}

function lastSent(file: ScenarioFile): GameAction | undefined {
    return file.actions.findLast((action) => action.source === ActionSource.User)
}

describe('the scenarios the harness offers', () => {
    it('offers one for each position the table must show', () => {
        expect(scenarios.map(([name]) => name).toSorted()).toEqual(
            [
                'first-turn',
                'start-under-way',
                'shared-city',
                'merge',
                'lone-approach-start',
                'orient-express-pick',
                'orient-express-claimed',
                'insolvent',
                'removal',
                'last-cube',
                'game-end',
                'game-end-five-seats-removal'
            ].toSorted()
        )
    })

    it.each(scenarios)(
        '%s is a valid saved game with every action that led to it, its seats invented',
        (_name, file) => {
            const { game, state, actions } = file
            expect(BalkanRailwaysGameStateValidator.Check(state)).toBe(true)
            expect(state.gameId).toBe(game.id)
            expect(actions.every((action) => action.gameId === game.id)).toBe(true)
            expect(actions).toHaveLength(state.actionCount)
            expect(game.players.map((player) => player.name)).toEqual(
                SEATS.slice(0, game.players.length)
            )
        }
    )

    it.each(scenarios)(
        '%s is a position the engine reaches from the players’ actions',
        (_name, file) => {
            expect(shown(replayed(file))).toEqual(shown(file.state))
        }
    )

    it('refuses a position placed by hand', () => {
        const placed = structuredClone(scenario('shared-city'))
        placed.state.players[0].cash = 999
        expect(() => expect(shown(replayed(placed))).toEqual(shown(placed.state))).toThrow()
    })

    it('shows what each scenario is named for', () => {
        const first = scenario('first-turn')
        expect(first.state.machineState).toBe(MachineState.ChoosingAction)
        expect(first.actions).toEqual([])

        const start = hydrated(scenario('start-under-way'))
        expect(start.machineState).toBe(MachineState.Building)
        expect(start.getPlayerState(start.turnPlayerId()).lastAction).toBe('start')

        const shared = scenario('shared-city').state
        expect(
            BALKAN_MAP.hexes.some(
                (hex) =>
                    BALKAN_MAP.isUrban(hex.id) &&
                    hex.kind !== 'trieste' &&
                    new Set(
                        shared.track
                            .filter((cube) => cube.hexId === hex.id)
                            .map((cube) => cube.playerId)
                    ).size >= 2
            )
        ).toBe(true)

        const merge = hydrated(scenario('merge'))
        expect(merge.getPlayerState(merge.turnPlayerId()).lastAction).toBe('merge')
        expect(railwaysOf(BALKAN_MAP, merge.track, merge.turnPlayerId()).length).toBeGreaterThan(1)

        const approach = lastSent(scenario('lone-approach-start'))
        expect(
            isBuildTrack(approach) &&
                approach.hexes.length === 1 &&
                BALKAN_MAP.kind(approach.hexes[0])
        ).toBe('istanbul-approach')

        expect(scenario('orient-express-pick').state.machineState).toBe(
            MachineState.ChoosingOrientExpressRoute
        )
        const claimed = scenario('orient-express-claimed')
        expect(claimed.state.orientExpress).toBeDefined()
        expect(claimed.actions.some(isChooseOrientExpressRoute)).toBe(true)

        const insolvent = hydrated(scenario('insolvent'))
        expect(
            insolvent.players.some(
                (player) => player.isInsolvent && !insolvent.out.includes(player.playerId)
            )
        ).toBe(true)

        const removal = scenario('removal')
        expect(removal.state.players).toHaveLength(5)
        expect(removal.actions.findLast(isEndTurn)?.metadata?.removed).toBe(true)

        const last = hydrated(scenario('last-cube'))
        expect(last.supplyOf(last.turnPlayerId())).toBe(1)

        const ended = scenario('game-end')
        expect(ended.state.players).toHaveLength(4)
        expect(ended.state.out).toEqual([])
        expect(ended.actions.findLast(isEndGame)?.metadata?.ranking).toHaveLength(4)

        const fiveSeats = scenario('game-end-five-seats-removal')
        expect(fiveSeats.state.players).toHaveLength(5)
        expect(fiveSeats.state.out.length).toBeGreaterThan(0)
        const ranking = fiveSeats.actions.findLast(isEndGame)?.metadata?.ranking ?? []
        expect(ranking.filter((place) => place.out).map((place) => place.playerId)).toEqual(
            fiveSeats.state.out.toReversed()
        )
    })
})
