import { describe, expect, it } from 'vitest'
import { ActionSource, GameEngine, GameStatus, type Game, type GameAction } from '@tabletop/common'
import {
    HydratedSpGameState,
    SpGameStateValidator,
    SpRuntime,
    type SpGameState
} from '@tabletop/southern-pacific'
import { SCENARIOS } from '$lib/testing/scenarioPositions.js'

type ScenarioFile = { game: Game; state: SpGameState; actions: GameAction[] }

// Every scenario the harness offers, read by Vite's glob rather than from the file system.
const files = import.meta.glob<ScenarioFile>('../../scenarios/*.json', {
    eager: true,
    import: 'default'
})
const scenarios = Object.entries(files).map(([path, file]): [string, ScenarioFile] => [
    path.replace(/^.*\//, '').replace(/\.json$/, ''),
    file
])

const engine = new GameEngine(SpRuntime)

// What a replay must reproduce: everything the table shows.
function shown(state: SpGameState) {
    return {
        machineState: state.machineState,
        activePlayerIds: state.activePlayerIds,
        players: state.players,
        railroads: state.railroads,
        auction: state.auction,
        operation: state.operation,
        sale: state.sale,
        bullMarketHolderId: state.bullMarketHolderId,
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
function replayed({ game, state, actions }: ScenarioFile): SpGameState {
    let start = structuredClone(state)
    for (const action of actions.toSorted((a, b) => (b.index ?? 0) - (a.index ?? 0))) {
        start = engine.undoProcessedAction({ action: withDates(action), state: start })
    }
    expect(start.actionCount).toBe(0)
    // The start is the one the engine deals for this game and its seed, so nothing was placed by
    // hand before the first action either.
    const { startedAt: _started, ...unstarted } = structuredClone(game)
    const { initialState } = engine.startGame(
        { ...unstarted, status: GameStatus.WaitingToStart },
        {
            masterSeed: start.masterSeed,
            startingPositions: { playerIds: start.turnManager.turnOrder }
        }
    )
    expect(shown(start)).toEqual(shown(initialState))
    let replay = start
    for (const action of actions.filter((one) => one.source === ActionSource.User)) {
        replay = engine.executeAction({ action: asSent(action), state: replay, game }).updatedState
    }
    return replay
}

describe('the scenarios the harness offers', () => {
    it('offers one for each position the table must show', () => {
        expect(scenarios.map(([name]) => name).toSorted()).toEqual(
            SCENARIOS.map((scenario) => scenario.slug).toSorted()
        )
    })

    it.each(scenarios)(
        '%s is a valid saved game with every action that led to it',
        (_name, file) => {
            const { game, state, actions } = file
            expect(SpGameStateValidator.Check(state)).toBe(true)
            expect(state.gameId).toBe(game.id)
            expect(actions.every((action) => action.gameId === game.id)).toBe(true)
            expect(actions).toHaveLength(state.actionCount)
            expect(game.players.map((player) => player.name)).toEqual([
                'Dana',
                'Rhys',
                'Ann',
                'Tovah'
            ])
        }
    )

    it.each(scenarios)(
        '%s is a position the engine reaches from the players’ actions',
        (_name, file) => {
            expect(shown(replayed(file))).toEqual(shown(file.state))
        }
    )

    it.each(scenarios)('%s shows the position it is named for', (name, file) => {
        const scenario = SCENARIOS.find((candidate) => candidate.slug === name)
        expect(scenario).toBeDefined()
        const state = new HydratedSpGameState(structuredClone(file.state))
        expect(scenario?.position(file, state)).toBe(true)
    })

    it('refuses a position placed by hand', () => {
        const [, file] = scenarios[0] ?? []
        if (!file) throw Error('No scenario')
        const placed = structuredClone(file)
        const railroad = placed.state.railroads[0]
        if (!railroad) throw Error('No railroad')
        railroad.treasury += 5
        expect(() => expect(shown(replayed(placed))).toEqual(shown(placed.state))).toThrow()
    })
})
