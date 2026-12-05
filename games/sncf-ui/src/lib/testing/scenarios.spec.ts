import { afterEach, describe, expect, it } from 'vitest'
import {
    ActionSource,
    GameEngine,
    GameStatus,
    GameValidator,
    type GameAction
} from '@tabletop/common'
import {
    MachineState,
    SncfRuntime,
    boardMap,
    buildableRailroads,
    emptyBoxCount,
    isEndGame,
    railroadsIn,
    startIsForced,
    type SncfGameState
} from '@tabletop/sncf'
import { cubeAccountingErrors } from '@tabletop/sncf/testing'
import {
    MARSEILLE,
    SCENARIO_RECIPES,
    SCENARIO_SEATS,
    endOf,
    germanStarts,
    lastTrackGain,
    marseilleBuilders,
    sellableNow,
    scenarioFile,
    sealingHexes,
    sharedPicks,
    type Position
} from './scenarios.js'
import { disposeSessions, openSessionOn } from './sessionHarness.js'

// The harness lists every file in src/scenarios under Scenarios, read here by Vite's glob.
const files = import.meta.glob<unknown>('../../scenarios/*.json', {
    eager: true,
    import: 'default'
})

const engine = new GameEngine(SncfRuntime)

// The file writes dates as ISO strings; the harness reads them back as dates.
function withDates(record: object, fields: readonly string[]): object {
    const dated: Record<string, unknown> = { ...record }
    for (const field of fields) {
        const value = dated[field]
        if (typeof value === 'string') {
            dated[field] = new Date(value)
        }
    }
    return dated
}

const GAME_DATES = ['createdAt', 'startedAt', 'updatedAt', 'lastActionAt', 'finishedAt']

function isAction(action: unknown): action is GameAction {
    return (
        typeof action === 'object' &&
        action !== null &&
        typeof Reflect.get(action, 'type') === 'string' &&
        typeof Reflect.get(action, 'gameId') === 'string'
    )
}

// A file as the harness reads it: the game and the actions with their dates, the state as the
// canonical schema has it.
function load(slug: string): Position {
    const file = files[`../../scenarios/${slug}.json`]
    if (typeof file !== 'object' || file === null) {
        throw Error(`No scenario ${slug}`)
    }
    const game: unknown = withDates(Reflect.get(file, 'game'), GAME_DATES)
    if (!GameValidator.Check(game)) {
        throw Error(`${slug}'s game is not a game`)
    }
    const listed: unknown = Reflect.get(file, 'actions')
    if (!Array.isArray(listed)) {
        throw Error(`${slug} lists no actions`)
    }
    const actions = listed.map((action: unknown) => {
        const dated = typeof action === 'object' && action ? withDates(action, ['createdAt']) : {}
        if (!isAction(dated)) {
            throw Error(`${slug} lists an action that is not one`)
        }
        return dated
    })
    const state: unknown = Reflect.get(file, 'state')
    if (!SncfRuntime.canonicalStateValidator.Check(state)) {
        throw Error(`${slug}'s state is not a canonical SNCF state`)
    }
    return { game, state, actions }
}

// A player’s action as it was sent, without its place in the history; the engine works out its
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

// Takes every action back to the start, checks that the start is the one the engine deals for the
// game and its seed, then plays the players' actions again through the engine, which adds the
// system actions itself.
function replayed({ game, state, actions }: Position): SncfGameState {
    let start: unknown = structuredClone(state)
    for (const action of actions.toSorted((a, b) => (b.index ?? 0) - (a.index ?? 0))) {
        if (!SncfRuntime.canonicalStateValidator.Check(start)) throw Error('Not canonical')
        start = engine.undoProcessedAction({ action, state: start })
    }
    if (!SncfRuntime.canonicalStateValidator.Check(start)) throw Error('Not canonical')
    expect(start.actionCount).toBe(0)
    const { startedAt: _started, ...unstarted } = structuredClone(game)
    const { initialState } = engine.startGame(
        { ...unstarted, status: GameStatus.WaitingToStart },
        {
            masterSeed: start.masterSeed,
            startingPositions: { playerIds: game.players.map((player) => player.id) }
        }
    )
    // The state's own id is the file's; the engine draws a new one for each game it starts.
    expect({ ...initialState, id: start.id }).toEqual(start)
    let replay: SncfGameState = start
    for (const action of actions.filter((one) => one.source === ActionSource.User)) {
        const { updatedState } = engine.executeCanonicalAction({
            action: asSent(action),
            state: replay,
            game
        })
        if (!SncfRuntime.canonicalStateValidator.Check(updatedState)) throw Error('Not canonical')
        replay = updatedState
    }
    return replay
}

afterEach(() => disposeSessions())

describe('the harness scenarios', () => {
    it.each(SCENARIO_RECIPES)('$name is the file the harness offers', async (recipe) => {
        const file = scenarioFile(recipe)
        expect(file.fileName).toBe(`${recipe.slug}.json`)
        await expect(file.contents).toMatchFileSnapshot(`../../scenarios/${file.fileName}`)
    })

    it('are the only scenario files', () => {
        const names = Object.keys(files).map((path) => path.split('/').at(-1))
        expect(names.toSorted()).toEqual(
            SCENARIO_RECIPES.map((recipe) => `${recipe.slug}.json`).toSorted()
        )
    })

    it.each(SCENARIO_RECIPES)(
        '$name loads and validates against the canonical schema',
        async (recipe) => {
            const position = load(recipe.slug)
            const { game, state, actions } = position
            expect(game.id).toBe(`scenario-${recipe.slug}`)
            expect(game.name).toBe(recipe.name)
            expect(state.gameId).toBe(game.id)
            expect(actions).toHaveLength(state.actionCount)
            expect(actions.every((action) => action.gameId === game.id)).toBe(true)
            expect(game.players.map((player) => player.name)).toEqual([...SCENARIO_SEATS])
            expect(state.mapId).toBe(recipe.mapId)
            expect(cubeAccountingErrors(state)).toEqual([])
            const session = await openSessionOn(position)
            expect(session.gameState.machineState).toBe(state.machineState)
            expect(session.actions).toHaveLength(actions.length)
        }
    )

    it.each(SCENARIO_RECIPES)('$name is reached from the players’ actions', (recipe) => {
        const position = load(recipe.slug)
        expect(replayed(position)).toEqual(position.state)
    })

    it('refuses a position placed by hand', () => {
        const placed = load('empty-box')
        placed.state.points['railroad.red'] += 1
        expect(() => expect(replayed(placed)).toEqual(placed.state)).toThrow()
    })

    it('shows what each scenario is named for', () => {
        const board = boardMap('map.fr')
        const opening = load('opening-turn')
        expect(opening.actions).toEqual([])
        expect(opening.state.machineState).toBe(MachineState.ChoosingAction)
        expect(buildableRailroads(board, opening.state)).toHaveLength(6)

        const shared = load('shared-hex-build').state
        expect(shared.machineState).toBe(MachineState.Building)
        expect(shared.building?.placed).toBeGreaterThanOrEqual(2)
        expect(sharedPicks(shared).length).toBeGreaterThan(0)

        const sale = load('sale-and-purchase').state
        expect(sale.machineState).toBe(MachineState.Buying)
        expect(sale.trade?.soldRailroadId).toBeDefined()

        // Some rows can be built and some cannot: the Railroads panel's gold goes on the first only.
        const empty = load('empty-box').state
        expect(empty.machineState).toBe(MachineState.ChoosingAction)
        expect(emptyBoxCount(empty)).toBeGreaterThanOrEqual(1)
        expect(buildableRailroads(board, empty).length).toBeGreaterThan(0)
        expect(buildableRailroads(board, empty).length).toBeLessThan(6)

        const sealed = load('sealed-suburb')
        expect(sealed.state.machineState).toBe(MachineState.Building)
        expect(lastTrackGain(sealed)).toBeGreaterThan(0)
        expect(sealingHexes(sealed.state).length).toBeGreaterThan(0)

        // The smoke test builds the first of these into Marseille.
        const last = load('last-turn').state
        expect(marseilleBuilders(last)).toEqual(['railroad.yellow'])
        expect(board.cityHexId(MARSEILLE)).toBe('hex.fr.2-8')

        const end = load('end-with-a-penalty')
        expect(end.state.result).toBeDefined()
        expect(endOf(end)).toEqual({ overLimit: expect.any(Number), tied: true })
        expect(endOf(end)?.overLimit).toBeGreaterThan(0)
    })

    it('shows what each Germany scenario is named for', () => {
        const germany = boardMap('map.de')
        const scenarios = SCENARIO_RECIPES.filter((recipe) => recipe.mapId === 'map.de')
        expect(scenarios.map((recipe) => recipe.slug)).toEqual([
            'germany-opening-turn',
            'germany-start-or-build',
            'germany-end'
        ])

        // The Locomotive's first turn: no railroad on the map, a start the only action.
        const opening = load('germany-opening-turn')
        expect(opening.actions).toEqual([])
        expect(opening.state.machineState).toBe(MachineState.ChoosingAction)
        expect(startIsForced(opening.state)).toBe(true)
        expect(germanStarts(opening.state)).toHaveLength(6)
        expect(Object.values(opening.state.track).flat()).toEqual([])

        // Later: some railroads to start, some to build, and the seat on the clock may sell.
        const later = load('germany-start-or-build').state
        expect(later.machineState).toBe(MachineState.ChoosingAction)
        expect(germanStarts(later).length).toBeGreaterThanOrEqual(2)
        expect(buildableRailroads(germany, later).length).toBeGreaterThanOrEqual(2)
        expect(sellableNow(later).length).toBeGreaterThan(0)

        // The end: every purple city holds a railroad.
        const end = load('germany-end')
        expect(end.state.result).toBeDefined()
        expect(end.actions.findLast(isEndGame)?.metadata?.triggers).toEqual(['purple-filled'])
        for (const city of germany.cities.filter((one) => one.colour === 'purple')) {
            expect(railroadsIn(end.state.track, city.hexId).length).toBeGreaterThan(0)
        }
    })
})
