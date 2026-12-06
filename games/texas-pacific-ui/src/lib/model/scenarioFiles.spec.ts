import { describe, expect, it } from 'vitest'
import { ActionSource, GameEngine, GameStatus, type Game, type GameAction } from '@tabletop/common'
import {
    DECISION_STEPS_TO_END,
    Decision,
    EndCondition,
    HydratedGoWest,
    HydratedTexasPacificGameState,
    MachineState,
    RailroadId,
    ShareAuctionKind,
    TexasPacificGameStateValidator,
    TexasPacificRuntime,
    Tiebreak,
    availableDecisions,
    isEndGame,
    isPayGeneralDividends,
    ranchesTaken,
    standing,
    takeableRanches,
    type TexasPacificGameState
} from '@tabletop/texas-pacific'

type ScenarioFile = { game: Game; state: TexasPacificGameState; actions: GameAction[] }

// Every scenario the harness offers, read by Vite's glob rather than from the file system.
const files = import.meta.glob<ScenarioFile>('../../scenarios/*.json', {
    eager: true,
    import: 'default'
})
const scenarios = Object.entries(files).map(([path, file]): [string, ScenarioFile] => [
    path.replace(/^.*\//, '').replace(/\.json$/, ''),
    file
])

const engine = new GameEngine(TexasPacificRuntime)
const SEATS = ['Dana', 'Rhys', 'Ann', 'Tovah', 'Imre', 'Bea']

// What a replay must reproduce: everything the table shows.
function shown(state: TexasPacificGameState) {
    return {
        machineState: state.machineState,
        activePlayerIds: state.activePlayerIds,
        players: state.players,
        railroads: state.railroads,
        decisions: state.decisions,
        ranchesOnMap: state.ranchesOnMap,
        shareAuction: state.shareAuction,
        trackDecision: state.trackDecision,
        rounds: state.rounds,
        result: state.result,
        winningPlayerIds: state.winningPlayerIds,
        actionCount: state.actionCount
    }
}

// A player's action as it was sent, without its place in the history; the engine works out its
// metadata again.
function asSent(action: GameAction & { metadata?: unknown }): GameAction {
    const {
        index: _index,
        undoPatch: _undo,
        forwardPatch: _forward,
        createdAt: _created,
        metadata: _metadata,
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
function replayed({ game, state, actions }: ScenarioFile): TexasPacificGameState {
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

function hydrated(name: string): HydratedTexasPacificGameState {
    return new HydratedTexasPacificGameState(structuredClone(scenario(name).state))
}

describe('the scenarios the harness offers', () => {
    it('offers one for each position the table must show', () => {
        expect(scenarios.map(([name]) => name).toSorted()).toEqual(
            [
                'initial-auction',
                'mid-game-decision',
                'track-build',
                'ranch-five-taken',
                'texas-pacific-opening',
                'go-west-offered',
                'gone-west',
                'general-dividends',
                'game-end',
                'game-end-tiebreak',
                'shared-win'
            ].toSorted()
        )
    })

    it.each(scenarios)(
        '%s is a valid saved game with every action that led to it, its seats invented names',
        (_name, file) => {
            const { game, state, actions } = file
            expect(TexasPacificGameStateValidator.Check(state)).toBe(true)
            expect(state.gameId).toBe(game.id)
            expect(actions.every((action) => action.gameId === game.id)).toBe(true)
            expect(actions).toHaveLength(state.actionCount)
            const names = game.players.map((player) => player.name)
            expect(names).toEqual(SEATS.slice(0, names.length))
        }
    )

    it.each(scenarios)(
        '%s is a position the engine reaches from the players’ actions',
        (_name, file) => {
            expect(shown(replayed(file))).toEqual(shown(file.state))
        }
    )

    it('refuses a position placed by hand', () => {
        const placed = structuredClone(scenario('track-build'))
        placed.state.railroads[0]?.track.push('austin')
        expect(() => expect(shown(replayed(placed))).toEqual(shown(placed.state))).toThrow()
    })

    it('the initial auction is the GH&H’s, with a bid and a pass, waiting on a seat that did not open it', () => {
        const state = hydrated('initial-auction')
        const auction = state.shareAuction
        expect(auction?.kind).toBe(ShareAuctionKind.Initial)
        expect(auction?.railroadId).toBe(RailroadId.GHH)
        expect(auction?.bidding.participants.some((seat) => seat.passed)).toBe(true)
        expect(auction?.bidding.participants.some((seat) => seat.bid !== undefined)).toBe(true)
        expect(state.bidding().currentBidderId).not.toBe(auction?.bidding.auctioneerId)
    })

    it('the mid-game Decision is in round 3 with every Decision open', () => {
        const state = hydrated('mid-game-decision')
        expect(state.machineState).toBe(MachineState.ChoosingDecision)
        expect(state.round()).toBe(3)
        const cash = state.getPlayerState(state.turnPlayerId()).cash
        expect(availableDecisions(state, cash)).toHaveLength(3)
    })

    it('the Track build has one hex built and more lit', () => {
        const state = hydrated('track-build')
        expect(state.machineState).toBe(MachineState.BuildingTrack)
        expect(state.trackDecision?.built).toHaveLength(1)
    })

    it('the Ranch Decision comes with five ranches taken and a sixth takeable', () => {
        const state = hydrated('ranch-five-taken')
        expect(state.machineState).toBe(MachineState.ChoosingDecision)
        expect(ranchesTaken(state)).toBe(5)
        expect(state.decisions[Decision.Ranch]).toBeLessThan(DECISION_STEPS_TO_END[Decision.Ranch])
        expect(takeableRanches(state).length).toBeGreaterThan(0)
    })

    it('the T&P opening auction has just opened', () => {
        const auction = hydrated('texas-pacific-opening').shareAuction
        expect(auction?.kind).toBe(ShareAuctionKind.Opening)
        expect(auction?.railroadId).toBe(RailroadId.TP)
        expect(
            auction?.bidding.participants.every((seat) => seat.bid === undefined && !seat.passed)
        ).toBe(true)
    })

    it('the build may Go West', () => {
        const state = hydrated('go-west-offered')
        expect(state.machineState).toBe(MachineState.BuildingTrack)
        expect(HydratedGoWest.canGoWest(state, state.turnPlayerId())).toBe(true)
    })

    it('a railroad has gone West', () => {
        const state = hydrated('gone-west')
        expect(state.machineState).toBe(MachineState.ChoosingDecision)
        expect(state.railroads.some((railroad) => railroad.wentWest)).toBe(true)
    })

    it('General Dividends were just paid, the next seat choosing', () => {
        const file = scenario('general-dividends')
        expect(file.state.machineState).toBe(MachineState.ChoosingDecision)
        expect(isPayGeneralDividends(file.actions.at(-1))).toBe(true)
    })

    it.each([
        ['game-end', Tiebreak.Cash, 1],
        ['game-end-tiebreak', Tiebreak.FewestCertificates, 1],
        ['shared-win', Tiebreak.Shared, 2]
    ])('%s is finished, settled by %s, with %i winners', (name, decidedBy, winners) => {
        const file = scenario(name)
        const state = hydrated(name)
        expect(state.result).toBeDefined()
        expect(standing(state)).toEqual({ winnerIds: state.winningPlayerIds, decidedBy })
        expect(state.winningPlayerIds).toHaveLength(winners)
        const ended = file.actions.findLast(isEndGame)?.metadata
        expect(ended?.endConditions.length).toBeGreaterThan(0)
        expect(Object.values(EndCondition)).toEqual(
            expect.arrayContaining(ended?.endConditions ?? [])
        )
    })
})
