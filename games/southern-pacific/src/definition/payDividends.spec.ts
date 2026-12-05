import { describe, expect, it } from 'vitest'
import { RailroadId } from '../maps/types.js'
import { OperationStep } from '../model/operation.js'
import { firstRound } from '../testing/initialAuctions.js'
import { railroadData, type Table } from '../testing/table.js'
import { ActionType } from './actions.js'
import { MachineState } from './states.js'

// The MKT (President Ann) paying dividends in the first round with an empty treasury and $13 of
// income: McAlester and Tulsa pay it $2 each, as the MP and the SLSF are there too, and Oklahoma
// City, Acme and Plainview $3 each. Ann holds two shares and Rhys one.
function mktPaying(owners: string[] = ['ann', 'ann', 'rhys']): Table {
    const table = firstRound()
    table.setUp((state) => {
        state.links.push(
            { linkId: 'acme~oklahoma-city', railroadId: RailroadId.MKT },
            { linkId: 'acme~plainview', railroadId: RailroadId.MKT },
            { linkId: 'mcalester~tulsa', railroadId: RailroadId.MKT },
            { linkId: 'mcalester~paris', railroadId: RailroadId.MP }
        )
        Object.assign(railroadData(state, RailroadId.MKT), { treasury: 0, owners })
        state.operation = { railroadId: RailroadId.MKT, built: 0, bought: 0 }
        state.machineState = MachineState.PayingDividends
        state.activePlayerIds = ['ann']
    })
    return table
}

function pay(table: Table, perShare: number) {
    return table.play('ann', {
        type: ActionType.PayDividends,
        railroadId: RailroadId.MKT,
        perShare
    })
}

describe('Pay Dividends (rules interpretations: only players’ shares are paid, the dividend amount)', () => {
    it('collects $13 of income into the empty treasury and pays $4 a share: $8 and $4, $1 left (Pay Dividends example)', () => {
        const table = mktPaying()
        expect(table.hydrated.income(RailroadId.MKT)).toBe(13)
        expect(table.validActions('ann')).toEqual([ActionType.PayDividends, ActionType.SkipStep])

        const [paid] = pay(table, 4)
        expect(paid).toMatchObject({
            metadata: {
                income: 13,
                payouts: [
                    { playerId: 'dana', amount: 0 },
                    { playerId: 'rhys', amount: 4 },
                    { playerId: 'ann', amount: 8 },
                    { playerId: 'tovah', amount: 0 }
                ],
                round: 1
            }
        })
        const state = table.hydrated
        expect(state.railroad(RailroadId.MKT).treasury).toBe(1)
        expect(state.getPlayerState('ann').cash).toBe(13)
        expect(state.getPlayerState('rhys').cash).toBe(19)
    })

    it('ends the operation: the next railroad in Railroad Order operates, run by its President', () => {
        const table = mktPaying()
        pay(table, 4)
        const state = table.hydrated
        expect(state.operation).toEqual({ railroadId: RailroadId.SLSF, built: 0, bought: 0 })
        expect(state.machineState).toBe(MachineState.OfferingStock)
        expect(state.activePlayerIds).toEqual(['tovah'])
    })

    it('refuses more per share than the treasury with this round’s income can pay the shares players hold', () => {
        const table = mktPaying()
        expect(() => pay(table, 5)).toThrow()
        expect(() => pay(table, 3.5)).toThrow()
        expect(() => pay(table, -1)).toThrow()
        pay(table, 0)
        expect(table.hydrated.railroad(RailroadId.MKT).treasury).toBe(13)
    })

    it('pays nothing on unsold shares, whose part stays in the treasury', () => {
        const table = mktPaying(['ann', 'rhys'])
        expect(() => pay(table, 7)).toThrow()
        pay(table, 6)
        const state = table.hydrated
        expect(state.railroad(RailroadId.MKT).treasury).toBe(1)
        expect(state.getPlayerState('ann').cash).toBe(11)
        expect(state.getPlayerState('rhys').cash).toBe(21)
    })

    it('is for the operating President alone', () => {
        const table = mktPaying()
        expect(() =>
            table.play('rhys', {
                type: ActionType.PayDividends,
                railroadId: RailroadId.MKT,
                perShare: 1
            })
        ).toThrow()
    })

    it('may be skipped, which collects no income and pays nothing', () => {
        const table = mktPaying()
        const [skip] = table.play('ann', { type: ActionType.SkipStep, railroadId: RailroadId.MKT })
        expect(skip).toMatchObject({ metadata: { step: OperationStep.PayDividends } })
        const state = table.hydrated
        expect(state.railroad(RailroadId.MKT).treasury).toBe(0)
        expect(state.getPlayerState('ann').cash).toBe(5)
        expect(state.operation?.railroadId).toBe(RailroadId.SLSF)
    })

    it('after the GH&H, ends the round’s operations and turns to the Bull Market', () => {
        const table = firstRound()
        table.setUp((state) => {
            state.operation = { railroadId: RailroadId.GHH, built: 0, bought: 0 }
            state.machineState = MachineState.PayingDividends
            state.activePlayerIds = ['rhys']
        })
        const processed = table.play('rhys', {
            type: ActionType.SkipStep,
            railroadId: RailroadId.GHH
        })
        expect(processed.map((action) => action.type)).toEqual([
            ActionType.SkipStep,
            ActionType.AwardBullMarketCard
        ])
        expect(table.state.operation).toBeUndefined()
        expect(table.state.machineState).toBe(MachineState.BullMarketOffer)
    })
})
