import { describe, expect, it } from 'vitest'
import { ActionSource, GameEngine, GameStatus, type Game, type GameAction } from '@tabletop/common'
import {
    GulfMobileOhioGameStateValidator,
    GulfMobileOhioRuntime,
    MachineState,
    isCancelCharter,
    isEndGame,
    isPayDividends,
    type GulfMobileOhioGameState
} from '@tabletop/gulf-mobile-ohio'
import { SEATS, useLargeBoard } from '$lib/testing/sessionHarness.js'

// The harness's scenarios, after Colorado Midland's scenarioFiles spec: each JSON file in
// src/scenarios, read by Vite's glob rather than from the file system, is a valid saved game whose
// players' actions, played again through the engine from the start it deals, reach the same table.

type ScenarioFile = { game: Game; state: GulfMobileOhioGameState; actions: GameAction[] }

const files = import.meta.glob<ScenarioFile>('../../scenarios/*.json', {
    eager: true,
    import: 'default'
})
const scenarios = Object.entries(files).map(([path, file]): [string, ScenarioFile] => [
    path.replace(/^.*\//, '').replace(/\.json$/, ''),
    file
])

const engine = new GameEngine(GulfMobileOhioRuntime)

useLargeBoard()

// What a replay must reproduce: everything the table shows.
function shown(state: GulfMobileOhioGameState) {
    return {
        machineState: state.machineState,
        activePlayerIds: state.activePlayerIds,
        players: state.players,
        track: state.track,
        railroads: state.railroads,
        shares: state.shares,
        saleMarker: state.saleMarker,
        consecutivePasses: state.consecutivePasses,
        auction: state.auction,
        building: state.building,
        result: state.result,
        winningPlayerIds: state.winningPlayerIds,
        actionCount: state.actionCount
    }
}

// A player's action as it was sent, without its place in the history.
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

// Deals the game's start again, its seed and its seats in order, and plays the players' actions
// through the engine, which adds the system actions itself.
function replayed({ game, state, actions }: ScenarioFile): GulfMobileOhioGameState {
    const { startedAt: _started, ...unstarted } = structuredClone(game)
    const { initialState } = engine.startGame(
        { ...unstarted, status: GameStatus.WaitingToStart },
        {
            masterSeed: state.masterSeed,
            startingPositions: { playerIds: game.players.map((player) => player.id) }
        }
    )
    let replay = initialState
    for (const action of actions.filter((one) => one.source === ActionSource.User)) {
        replay = engine.executeAction({ action: asSent(action), state: replay, game }).updatedState
    }
    return replay
}

// Each scenario and the position it holds.
const POSITIONS: Record<string, (file: ScenarioFile) => boolean> = {
    'first-action': ({ state }) =>
        state.machineState === MachineState.ChoosingAction && state.actionCount === 0,
    'action-choice': ({ state }) => state.machineState === MachineState.ChoosingAction,
    'charter-auction': ({ state }) =>
        state.machineState === MachineState.Bidding && state.auction?.share === 'charter',
    'common-auction': ({ state }) =>
        state.machineState === MachineState.Bidding && state.auction?.share === 'common',
    'colour-choice': ({ state }) => state.machineState === MachineState.ChoosingColour,
    'home-choice': ({ state }) => state.machineState === MachineState.ChoosingHome,
    'charter-build': ({ state }) =>
        state.machineState === MachineState.Building && state.building?.kind === 'charter',
    'common-build-finish': ({ state }) =>
        state.machineState === MachineState.Building && state.building?.kind === 'common',
    'presidential-build': ({ state }) =>
        state.machineState === MachineState.Building && state.building?.kind === 'presidential',
    'dividends-paid': ({ actions }) => isPayDividends(actions.at(-1)),
    'waiting-view': ({ state }) => state.machineState === MachineState.ChoosingAction,
    'cancelled-charter': ({ actions }) => isCancelCharter(actions.at(-1)),
    'six-colours-end': ({ state, actions }) =>
        state.machineState === MachineState.Ended &&
        actions.findLast(isEndGame)?.metadata?.cause === 'six-colours',
    'all-passed-end': ({ state, actions }) =>
        state.machineState === MachineState.Ended &&
        actions.findLast(isEndGame)?.metadata?.cause === 'all-passed',
    'five-seats': ({ game }) => game.players.length === 5,
    'three-seats': ({ game }) => game.players.length === 3
}

describe('the scenarios the harness offers', () => {
    it('offers one for each position the table must show, every state a game rests in among them', () => {
        expect(scenarios.map(([name]) => name).toSorted()).toEqual(
            Object.keys(POSITIONS).toSorted()
        )
        const resting = new Set(scenarios.map(([, file]) => file.state.machineState))
        expect([...resting].toSorted()).toEqual(
            [
                MachineState.ChoosingAction,
                MachineState.Bidding,
                MachineState.ChoosingColour,
                MachineState.ChoosingHome,
                MachineState.Building,
                MachineState.Ended
            ].toSorted()
        )
    })

    it.each(scenarios)(
        '%s is a valid saved game with every action that led to it, its seats invented',
        (name, file) => {
            const { game, state, actions } = file
            expect(GulfMobileOhioGameStateValidator.Check(state)).toBe(true)
            expect(state.gameId).toBe(game.id)
            expect(actions.every((action) => action.gameId === game.id)).toBe(true)
            expect(actions).toHaveLength(state.actionCount)
            expect(game.players.map((player) => player.name)).toEqual(
                SEATS.slice(0, game.players.length)
            )
            expect(POSITIONS[name]?.(file), `${name} holds its position`).toBe(true)
        }
    )

    it.each(scenarios)('%s is reached again by its players’ actions from its start', (_, file) => {
        expect(shown(replayed(file))).toEqual(shown(file.state))
    })
})
