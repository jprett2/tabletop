import { describe, expect, it } from 'vitest'
import { GameResult, assertExists, validateGameResult } from '@tabletop/common'
import { DALLAS, HexKind, MAP_HEXES } from '../components/map.js'
import { RailroadId, buildableCubes, railroadDefinition } from '../components/railroads.js'
import { Decision } from '../components/rules.js'
import { isEndGame } from '../actions/endGame.js'
import { isPayGeneralDividends } from '../actions/payGeneralDividends.js'
import { EndCondition } from '../model/endCheck.js'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'
import { Tiebreak } from '../model/standings.js'
import { Table, holdings, openedTable } from '../testing/table.js'
import { ActionType } from './actions.js'
import { TexasPacificRuntime } from './runtime.js'
import { MachineState } from './states.js'

const PLAIN_HEXES = MAP_HEXES.filter((hex) => hex.kind === HexKind.Plain).map((hex) => hex.id)

// The turn player takes the Ranch Decision with no ranch; with markerIntoEnd its marker joins
// Stock's in End and General Dividends follow.
function takeDecision(table: Table, markerIntoEnd: boolean) {
    table.edit((state) => {
        state.decisions[Decision.Stock] = 3
        state.decisions[Decision.Ranch] = markerIntoEnd ? 3 : 0
    })
    table.act(table.active, { type: ActionType.ChooseRanch })
}

function buildAllTrack(state: HydratedTexasPacificGameState, railroadId: RailroadId) {
    state.railroad(railroadId).track.push(...PLAIN_HEXES.slice(0, buildableCubes(railroadId)))
}

function sellOut(state: HydratedTexasPacificGameState, railroadId: RailroadId) {
    const seats = state.seatOrder
    const holders = Array.from(
        { length: railroadDefinition(railroadId).shares },
        (_, index) => seats[index % seats.length] ?? ''
    )
    state.railroad(railroadId).shares = holdings(...holders)
}

// Seven rounds played and the eighth under way.
function inTheLastRound(state: HydratedTexasPacificGameState) {
    state.rounds.series = Array.from({ length: 7 }, (_, index) => ({
        type: 'round',
        number: index + 1,
        start: index * 10,
        end: index * 10 + 10
    }))
    state.rounds.startRound(70)
}

// Only `left` Ranch markers still on the map; the 6th taken opened the T&P.
function leaveRanches(state: HydratedTexasPacificGameState, left: number) {
    state.ranchesOnMap = state.ranchesOnMap.slice(0, left)
    state.railroad(RailroadId.TP).track = [DALLAS]
}

function endGame(table: Table) {
    return table.processed.filter(isEndGame).map((action) => action.metadata)
}

const CONDITIONS: [string, EndCondition, (state: HydratedTexasPacificGameState) => void][] = [
    [
        'three railroads have built all their track',
        EndCondition.TrackBuilt,
        (state) => {
            buildAllTrack(state, RailroadId.GHH)
            buildAllTrack(state, RailroadId.KATY)
            buildAllTrack(state, RailroadId.MP)
        }
    ],
    [
        'two railroads have built all their track and a third has gone West',
        EndCondition.TrackBuilt,
        (state) => {
            buildAllTrack(state, RailroadId.GHH)
            buildAllTrack(state, RailroadId.KATY)
            state.railroad(RailroadId.SP).wentWest = true
        }
    ],
    [
        'four railroads have every certificate held, the T&P among them',
        EndCondition.SharesSold,
        (state) => {
            state.railroad(RailroadId.TP).track = [DALLAS]
            sellOut(state, RailroadId.GHH)
            sellOut(state, RailroadId.KATY)
            sellOut(state, RailroadId.TP)
            sellOut(state, RailroadId.SP)
        }
    ],
    [
        '7 Ranch markers are left on the map',
        EndCondition.RanchesTaken,
        (state) => {
            leaveRanches(state, 7)
        }
    ],
    ['the eighth round is played', EndCondition.RoundsPlayed, inTheLastRound]
]

describe.each(CONDITIONS)('the end of the game when %s (End of game)', (_name, condition, meet) => {
    it('comes right after General Dividends, which are paid first', () => {
        const table = openedTable()
        table.edit(meet)
        takeDecision(table, true)
        const [dividends, ending] = table.processed.slice(-2)
        expect(isPayGeneralDividends(dividends)).toBe(true)
        expect(ending).toMatchObject({
            type: ActionType.EndGame,
            metadata: { endConditions: [condition] }
        })
        expect(table.state.machineState).toBe(MachineState.EndOfGame)
        expect(table.state.activePlayerIds).toEqual([])
        expect(() => validateGameResult(table.state)).not.toThrow()
    })

    it('waits for General Dividends when it holds after another turn (rulings: the end check)', () => {
        const table = openedTable()
        table.edit(meet)
        takeDecision(table, false)
        expect(table.state.machineState).toBe(MachineState.ChoosingDecision)
        expect(table.state.result).toBeUndefined()
        expect(table.active).toBe(table.seat(1))
        takeDecision(table, true)
        expect(table.state.machineState).toBe(MachineState.EndOfGame)
    })
})

describe('the end of the game (End of game)', () => {
    it('waits for the round’s General Dividends when a turn’s own action meets a condition: the 15th Ranch marker taken (rulings: the end check)', () => {
        const table = openedTable()
        const taker = table.active
        const [ranch] = table.state.ranchesOnMap
        assertExists(ranch, 'A Ranch marker is on the map')
        table.edit((state) => {
            leaveRanches(state, 8)
            state.railroad(RailroadId.KATY).track.push(ranch)
            state.decisions[Decision.Stock] = 3
        })
        table.act(taker, { type: ActionType.ChooseRanch, hexId: ranch })
        expect(table.state.ranchesOnMap).toHaveLength(7)
        expect(endGame(table)).toEqual([])
        expect(table.state.machineState).toBe(MachineState.ChoosingDecision)
        expect(table.active).toBe(table.seat(1))
        const cash = table.cash(taker)
        takeDecision(table, true)
        const [dividends, ending] = table.processed.slice(-2)
        expect(isPayGeneralDividends(dividends)).toBe(true)
        expect(ending).toMatchObject({
            type: ActionType.EndGame,
            metadata: { endConditions: [EndCondition.RanchesTaken] }
        })
        // The taker's GH&H certificate pays $3 and the Ranch marker $1 before the game ends.
        expect(table.cash(taker)).toBe(cash + 3 + 1)
        expect(table.hydrated.getPlayerState(taker).ranches).toBe(1)
    })

    it('does not come when two railroads have built all their track and a third is out of money', () => {
        const table = openedTable()
        table.edit((state) => {
            buildAllTrack(state, RailroadId.GHH)
            buildAllTrack(state, RailroadId.KATY)
            state.railroad(RailroadId.MP).treasury = 0
        })
        takeDecision(table, true)
        expect(endGame(table)).toEqual([])
        expect(table.state.machineState).toBe(MachineState.ChoosingDecision)
    })

    it('does not come after seven rounds', () => {
        const table = openedTable()
        table.edit((state) => {
            inTheLastRound(state)
            state.rounds.series.pop()
            state.rounds.series.pop()
            state.rounds.startRound(60)
        })
        takeDecision(table, true)
        expect(endGame(table)).toEqual([])
        expect(table.hydrated.round()).toBe(8)
    })
})

type Finish = { cash: number; ranches?: number }

// An end condition met, nobody holding a certificate unless the change says so, and each seat's
// cash and Ranch markers as given; then the turn that pays the last General Dividends.
function finish(
    table: Table,
    seats: Finish[],
    change?: (state: HydratedTexasPacificGameState) => void
) {
    table.edit((state) => {
        leaveRanches(state, 7)
        for (const railroad of state.railroads) railroad.shares = {}
        seats.forEach(({ cash, ranches = 0 }, index) => {
            const player = state.getPlayerState(table.seat(index))
            player.cash = cash
            player.ranches = ranches
        })
        change?.(state)
    })
    takeDecision(table, true)
}

describe('the winner (End of game)', () => {
    it('is the player with the most cash, each player scored by cash alone', () => {
        const table = openedTable()
        const [dana, rhys, ann, tovah] = [0, 1, 2, 3].map((index) => table.seat(index))
        finish(table, [{ cash: 60 }, { cash: 40 }, { cash: 20 }, { cash: 10 }])
        expect(table.state.result).toBe(GameResult.Win)
        expect(table.state.winningPlayerIds).toEqual([dana])
        expect(endGame(table)[0]).toMatchObject({ winnerIds: [dana], decidedBy: Tiebreak.Cash })
        expect(TexasPacificRuntime.scoring.finalScores(table.state)).toEqual({
            [dana]: 60,
            [rhys]: 40,
            [ann]: 20,
            [tovah]: 10
        })
    })

    it('counts the $1 each Ranch marker pays at the last General Dividends, but not the markers themselves (rulings: Ranch markers at the end)', () => {
        const table = openedTable()
        const [dana, rhys] = [table.seat(0), table.seat(1)]
        finish(table, [
            { cash: 40, ranches: 1 },
            { cash: 36, ranches: 6 },
            { cash: 1 },
            { cash: 1 }
        ])
        expect(table.state.winningPlayerIds).toEqual([rhys])
        const scores = TexasPacificRuntime.scoring.finalScores(table.state)
        expect(scores[dana]).toBe(41)
        expect(scores[rhys]).toBe(42)
    })

    it('goes, among those tied on cash, to the one holding the fewest certificates', () => {
        const table = openedTable()
        const [dana, rhys] = [table.seat(0), table.seat(1)]
        // The Katy at 4 with three certificates sold pays $2 each: Dana +2, Rhys +4.
        finish(table, [{ cash: 48 }, { cash: 46 }, { cash: 10 }, { cash: 10 }], (state) => {
            state.railroad(RailroadId.KATY).shares = holdings(dana, rhys, rhys)
        })
        expect(table.state.players.map((player) => player.cash).slice(0, 2)).toEqual([50, 50])
        expect(table.state.result).toBe(GameResult.Win)
        expect(table.state.winningPlayerIds).toEqual([dana])
        expect(endGame(table)[0]).toMatchObject({
            winnerIds: [dana],
            decidedBy: Tiebreak.FewestCertificates
        })
    })

    it('goes, among those still tied, to the one holding the most Ranch markers', () => {
        const table = openedTable()
        const [rhys, ann] = [table.seat(1), table.seat(2)]
        finish(table, [
            { cash: 10 },
            { cash: 48, ranches: 2 },
            { cash: 49, ranches: 1 },
            { cash: 10 }
        ])
        expect([table.cash(rhys), table.cash(ann)]).toEqual([50, 50])
        expect(table.state.winningPlayerIds).toEqual([rhys])
        expect(endGame(table)[0]).toMatchObject({
            winnerIds: [rhys],
            decidedBy: Tiebreak.MostRanches
        })
    })

    it('is shared by the players tied on cash, certificates and Ranch markers', () => {
        const table = openedTable()
        const [dana, ann] = [table.seat(0), table.seat(2)]
        finish(table, [
            { cash: 49, ranches: 1 },
            { cash: 30 },
            { cash: 49, ranches: 1 },
            { cash: 30, ranches: 3 }
        ])
        expect(table.state.result).toBe(GameResult.Draw)
        expect(table.state.winningPlayerIds).toEqual([dana, ann])
        expect(endGame(table)[0]).toMatchObject({
            winnerIds: [dana, ann],
            decidedBy: Tiebreak.Shared
        })
        expect(() => validateGameResult(table.state)).not.toThrow()
    })
})

describe('the progress (End of game)', () => {
    const progress = (table: Table) => TexasPacificRuntime.progression.progress(table.state)

    it('reports the initial auctions first', () => {
        expect(progress(new Table(4))).toEqual({ fraction: 0, label: 'Initial auctions' })
    })

    it('reports the round, the ranches taken and the railroads sold out and out of track, from the condition nearest to holding', () => {
        const table = openedTable()
        expect(progress(table)).toEqual({
            fraction: 0,
            label: 'Round 1 of 8 · 0 ranches taken · 0 sold out · 0 out of track'
        })
        table.edit((state) => {
            leaveRanches(state, 13)
            sellOut(state, RailroadId.GHH)
            state.railroad(RailroadId.KATY).wentWest = true
        })
        expect(progress(table)).toEqual({
            fraction: 9 / 15,
            label: 'Round 1 of 8 · 9 ranches taken · 1 sold out · 1 out of track'
        })
    })

    it('reports the last round once an end condition holds, or in the eighth round', () => {
        const table = openedTable()
        table.edit((state) => {
            leaveRanches(state, 7)
        })
        expect(progress(table)).toEqual({ fraction: 1, label: 'Round 1 · last round', final: true })
        const last = openedTable()
        last.edit(inTheLastRound)
        expect(progress(last)).toEqual({ fraction: 1, label: 'Round 8 · last round', final: true })
    })

    it('reports the game over once it has ended', () => {
        const table = openedTable()
        finish(table, [{ cash: 60 }, { cash: 40 }, { cash: 20 }, { cash: 10 }])
        expect(progress(table)).toEqual({
            fraction: 1,
            label: 'Game over after 1 round',
            final: true
        })
    })
})
