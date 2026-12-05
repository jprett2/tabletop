import { describe, expect, it } from 'vitest'
import { ActionSource, GameEngine, GameStatus, type Game, type GameAction } from '@tabletop/common'
import {
    ColoradoMidlandGameStateValidator,
    ColoradoMidlandRuntime,
    MachineState,
    coloradoBoard,
    isBuildTrack,
    isEndGame,
    isShutDownMine,
    railroadsIn,
    takeoverOffer,
    type ColoradoMidlandGameState,
    type EndTrigger
} from '@tabletop/colorado-midland'
import { SEATS } from '$lib/testing/sessionHarness.js'

type ScenarioFile = { game: Game; state: ColoradoMidlandGameState; actions: GameAction[] }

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

const engine = new GameEngine(ColoradoMidlandRuntime)
const board = coloradoBoard()

// What a replay must reproduce: everything the table shows.
function shown(state: ColoradoMidlandGameState) {
    return {
        machineState: state.machineState,
        activePlayerIds: state.activePlayerIds,
        players: state.players,
        track: state.track,
        railroads: state.railroads,
        declinedTakeover: state.declinedTakeover,
        mineTrack: state.mineTrack,
        replacementOrder: state.replacementOrder,
        setAside: state.setAside,
        discards: state.discards,
        building: state.building,
        endTriggers: state.endTriggers,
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

// Takes every action back to the start, then plays the players' actions again from there through
// the engine, which adds the system actions itself.
function replayed({ game, state, actions }: ScenarioFile): ColoradoMidlandGameState {
    let start = structuredClone(state)
    for (const action of actions.toSorted((a, b) => (b.index ?? 0) - (a.index ?? 0))) {
        start = engine.undoProcessedAction({ action: withDates(action), state: start })
    }
    expect(start.actionCount).toBe(0)
    // The start is the one the engine deals for this game, its seed and its seats in order, so
    // nothing was placed by hand before the first action either.
    const { startedAt: _started, ...unstarted } = structuredClone(game)
    const { initialState } = engine.startGame(
        { ...unstarted, status: GameStatus.WaitingToStart },
        {
            masterSeed: start.masterSeed,
            startingPositions: { playerIds: game.players.map((player) => player.id) }
        }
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

function lastSent(file: ScenarioFile): GameAction | undefined {
    return file.actions.findLast((action) => action.source === ActionSource.User)
}

describe('the scenarios the harness offers', () => {
    it('offers one for each position the table must show', () => {
        expect(scenarios.map(([name]) => name).toSorted()).toEqual(
            [
                'first-build',
                'pass-entry',
                'full-city',
                'takeover',
                'shut-down',
                'refill',
                'game-end-sixty-vp',
                'game-end-empty-holdings',
                'game-end-could-not-spend',
                'game-end-every-district-reached'
            ].toSorted()
        )
    })

    it.each(scenarios)(
        '%s is a valid saved game with every action that led to it, its seats invented',
        (_name, file) => {
            const { game, state, actions } = file
            expect(ColoradoMidlandGameStateValidator.Check(state)).toBe(true)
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
        const placed = structuredClone(scenario('first-build'))
        placed.state.players[0].vp = 40
        expect(() => expect(shown(replayed(placed))).toEqual(shown(placed.state))).toThrow()
    })

    it('shows what each scenario is named for', () => {
        const first = scenario('first-build')
        expect(first.state.machineState).toBe(MachineState.Building)
        expect(first.state.building?.pointsLeft).toBe(5)
        expect(first.actions.filter((action) => action.type === 'Build')).toHaveLength(1)

        const pass = lastSent(scenario('pass-entry'))
        expect(isBuildTrack(pass) && board.terrain(pass.hexId)).toBe('pass')

        const city = scenario('full-city').state
        expect(city.machineState).toBe(MachineState.ChoosingAction)
        expect(
            board.hexes.some(
                (hex) =>
                    hex.terrain === 'city' &&
                    railroadsIn(city.track, hex.id).length === board.capacity(hex.id)
            )
        ).toBe(true)

        const takeover = scenario('takeover').state
        expect(takeover.machineState).toBe(MachineState.Building)
        expect(takeoverOffer(takeover)).toBeDefined()

        const shut = lastSent(scenario('shut-down'))
        expect(isShutDownMine(shut) && shut.replacementDistrictId).toBeTruthy()

        const refill = scenario('refill').state
        expect(refill.machineState).toBe(MachineState.ReplacingMines)
        expect(refill.players).toHaveLength(5)
        expect(refill.replacementOrder.some((box) => refill.mineTrack[box.position])).toBe(true)

        const ends: [string, EndTrigger][] = [
            ['game-end-sixty-vp', 'sixty-vp'],
            ['game-end-empty-holdings', 'empty-holdings'],
            ['game-end-could-not-spend', 'could-not-spend'],
            ['game-end-every-district-reached', 'every-district-reached']
        ]
        for (const [name, trigger] of ends) {
            const ended = scenario(name)
            expect(ended.state.result, name).toBeDefined()
            expect(ended.actions.findLast(isEndGame)?.metadata?.triggersMet, name).toEqual([
                trigger
            ])
        }
    })
})
