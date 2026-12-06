import { describe, expect, it } from 'vitest'
import { RailroadId } from '../components/railroads.js'
import { Decision } from '../components/rules.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { holdings, openedTable, type Table } from '../testing/table.js'
import { isPayGeneralDividends } from './payGeneralDividends.js'

// The turn player takes the Ranch Decision with no ranch, its marker joining Stock's in End.
function takeSecondMarkerIntoEnd(table: Table) {
    table.edit((state) => {
        state.decisions[Decision.Stock] = 3
        state.decisions[Decision.Ranch] = 3
    })
    table.act(table.active, { type: ActionType.ChooseRanch })
}

function generalDividends(table: Table) {
    return table.processed.filter(isPayGeneralDividends).map((action) => action.metadata)
}

function cashChanges(table: Table, change: () => void): number[] {
    const before = table.state.players.map((player) => player.cash)
    change()
    return table.state.players.map((player, index) => player.cash - (before[index] ?? 0))
}

describe('General Dividends (General Dividends)', () => {
    it('pay each certificate held its railroad’s income divided by the certificates sold, rounded up', () => {
        const table = openedTable()
        const [dana, rhys, ann, tovah] = [0, 1, 2, 3].map((index) => table.seat(index))
        table.edit((state) => {
            state.railroad(RailroadId.GHH).shares = holdings(dana, rhys)
        })
        const paid = cashChanges(table, () => takeSecondMarkerIntoEnd(table))
        expect(paid).toEqual([2, 2 + 4, 5, 6])
        const [dividends] = generalDividends(table)
        expect(dividends?.rates).toEqual([
            { railroadId: RailroadId.GHH, income: 3, perShare: 2 },
            { railroadId: RailroadId.KATY, income: 4, perShare: 4 },
            { railroadId: RailroadId.MP, income: 5, perShare: 5 },
            { railroadId: RailroadId.SP, income: 6, perShare: 6 }
        ])
        expect(dividends?.payouts).toEqual([
            { playerId: dana, railroadId: RailroadId.GHH, shares: 1, amount: 2 },
            { playerId: rhys, railroadId: RailroadId.GHH, shares: 1, amount: 2 },
            { playerId: rhys, railroadId: RailroadId.KATY, shares: 1, amount: 4 },
            { playerId: ann, railroadId: RailroadId.MP, shares: 1, amount: 5 },
            { playerId: tovah, railroadId: RailroadId.SP, shares: 1, amount: 6 }
        ])
    })

    it('pay nothing for a railroad with no certificate held, and come from the bank, leaving the treasuries alone', () => {
        const table = openedTable()
        table.edit((state) => {
            state.railroad(RailroadId.MP).shares = {}
        })
        const treasuries = table.state.railroads.map((railroad) => railroad.treasury)
        const paid = cashChanges(table, () => takeSecondMarkerIntoEnd(table))
        expect(paid[2]).toBe(0)
        const [dividends] = generalDividends(table)
        expect(dividends?.rates.map((rate) => rate.railroadId)).not.toContain(RailroadId.MP)
        expect(table.state.railroads.map((railroad) => railroad.treasury)).toEqual(treasuries)
    })

    it('pay the holders of a railroad gone West (rulings: going West)', () => {
        const table = openedTable()
        const tovah = table.seat(3)
        table.edit((state) => {
            const sp = state.railroad(RailroadId.SP)
            sp.wentWest = true
            sp.treasury = 0
        })
        const paid = cashChanges(table, () => takeSecondMarkerIntoEnd(table))
        expect(paid[3]).toBe(6)
        expect(generalDividends(table)[0]?.payouts).toContainEqual({
            playerId: tovah,
            railroadId: RailroadId.SP,
            shares: 1,
            amount: 6
        })
    })

    it('then pay every player $1 for each Ranch marker held', () => {
        const table = openedTable()
        const [dana, , ann] = [0, 1, 2].map((index) => table.seat(index))
        table.edit((state) => {
            for (const railroad of state.railroads) railroad.shares = {}
            state.getPlayerState(dana).ranches = 3
            state.getPlayerState(ann).ranches = 1
        })
        const paid = cashChanges(table, () => takeSecondMarkerIntoEnd(table))
        expect(paid).toEqual([3, 0, 1, 0])
        expect(generalDividends(table)[0]?.ranchIncome).toEqual([
            { playerId: dana, ranches: 3, amount: 3 },
            { playerId: ann, ranches: 1, amount: 1 }
        ])
    })

    it('then send every marker back to Start and end the round, and play passes to the turn player’s left', () => {
        const table = openedTable()
        takeSecondMarkerIntoEnd(table)
        expect(generalDividends(table)[0]).toMatchObject({
            round: 1,
            markersBefore: { [Decision.Stock]: 3, [Decision.Ranch]: 4, [Decision.Track]: 0 }
        })
        expect(table.state.decisions).toEqual({
            [Decision.Stock]: 0,
            [Decision.Ranch]: 0,
            [Decision.Track]: 0
        })
        expect(table.state.machineState).toBe(MachineState.ChoosingDecision)
        expect(table.active).toBe(table.seat(1))
        expect(table.hydrated.round()).toBe(2)
        expect(table.state.rounds.series.map((round) => round.number)).toEqual([1, 2])
        expect(table.state.result).toBeUndefined()
    })

    it('are not paid while fewer than two markers are in End', () => {
        const table = openedTable()
        table.edit((state) => {
            state.decisions[Decision.Stock] = 3
        })
        table.act(table.active, { type: ActionType.ChooseRanch })
        expect(generalDividends(table)).toEqual([])
        expect(table.state.decisions[Decision.Stock]).toBe(3)
        expect(table.hydrated.round()).toBe(1)
    })
})
