import { describe, expect, it } from 'vitest'
import { assertExists, latestPlayerUndoTarget, playerUndoReach } from '@tabletop/common'
import { SP_MAP } from '../maps/map.js'
import { RailroadId } from '../maps/types.js'
import { SaleParty } from '../model/sale.js'
import { firstRound } from '../testing/initialAuctions.js'
import { railroadData, type Table } from '../testing/table.js'
import { ActionType } from './actions.js'
import { MachineState } from './states.js'

// The Build/Buy example on the provisional map, where the MP's home is Texarkana: the MKT
// (President Ann, $20 in its treasury) runs McAlester–Oklahoma City–Acme, and the MP (President
// Rhys) runs Texarkana–Paris–McAlester, so McAlester pays each of them $2.
function mktBuilding(): Table {
    const table = firstRound()
    table.setUp((state) => {
        state.links.push(
            { linkId: 'acme~oklahoma-city', railroadId: RailroadId.MKT },
            { linkId: 'mcalester~paris', railroadId: RailroadId.MP }
        )
        state.operation = { railroadId: RailroadId.MKT, built: 0, bought: 0 }
        state.machineState = MachineState.BuildingTrack
        state.activePlayerIds = ['ann']
    })
    return table
}

// The same position with only the cubes given left to the MKT, its other links spread over the
// board away from McAlester and Paris.
function mktWithCubes(cubes: number): Table {
    const table = mktBuilding()
    const spare = SP_MAP.links
        .map((candidate) => candidate.id)
        .filter((linkId) => !table.state.links.some((built) => built.linkId === linkId))
        .filter(
            (linkId) =>
                !SP_MAP.link(linkId).ends.some((end) => ['mcalester', 'paris'].includes(end))
        )
        .slice(0, 13 - cubes)
    table.setUp((state) => {
        state.links.push(...spare.map((linkId) => ({ linkId, railroadId: RailroadId.MKT })))
    })
    return table
}

function offer(table: Table, linkId: string, price: number) {
    return table.play('ann', {
        type: ActionType.OfferPurchase,
        railroadId: RailroadId.MKT,
        linkId,
        price
    })
}

function indexOf(table: Table, type: ActionType): number {
    const index = table.actions.findLast((action) => action.type === type)?.index
    assertExists(index, `No ${type} was played`)
    return index
}

describe('the Build/Buy example (rules interpretations: how a sale is agreed, income follows the rule)', () => {
    it('builds Acme–Plainview, then buys McAlester–Paris after an offer of $7 and a counter of $9: MP $8 to $5, MKT $11 to $14', () => {
        const table = mktBuilding()
        expect(table.hydrated.income(RailroadId.MKT)).toBe(8)
        expect(table.hydrated.income(RailroadId.MP)).toBe(8)
        table.play('ann', {
            type: ActionType.BuildTrack,
            railroadId: RailroadId.MKT,
            linkId: 'acme~plainview'
        })
        expect(table.hydrated.income(RailroadId.MKT)).toBe(11)
        expect(table.validActions('ann')).toContain(ActionType.OfferPurchase)

        offer(table, 'mcalester~paris', 7)
        expect(table.state.machineState).toBe(MachineState.SaleNegotiation)
        expect(table.state.sale).toEqual({
            linkId: 'mcalester~paris',
            price: 7,
            awaiting: SaleParty.Seller
        })
        expect(table.state.activePlayerIds).toEqual(['rhys'])
        expect(table.validActions('rhys')).toEqual([
            ActionType.AcceptOffer,
            ActionType.DeclineOffer,
            ActionType.CounterOffer
        ])

        table.play('rhys', { type: ActionType.CounterOffer, price: 9 })
        expect(table.state.sale).toEqual({
            linkId: 'mcalester~paris',
            price: 9,
            awaiting: SaleParty.Buyer
        })
        expect(table.state.activePlayerIds).toEqual(['ann'])
        expect(table.validActions('ann')).toEqual([
            ActionType.AcceptOffer,
            ActionType.CounterOffer,
            ActionType.WithdrawOffer
        ])

        const [accept] = table.play('ann', { type: ActionType.AcceptOffer })
        expect(accept).toMatchObject({
            metadata: {
                terms: {
                    buyerRailroadId: RailroadId.MKT,
                    sellerRailroadId: RailroadId.MP,
                    linkId: 'mcalester~paris',
                    price: 9
                },
                incomes: [
                    { railroadId: RailroadId.SP, before: 5, after: 5 },
                    { railroadId: RailroadId.TP, before: 6, after: 6 },
                    { railroadId: RailroadId.MP, before: 8, after: 5 },
                    { railroadId: RailroadId.MKT, before: 11, after: 14 },
                    { railroadId: RailroadId.SLSF, before: 6, after: 6 },
                    { railroadId: RailroadId.GHH, before: 5, after: 5 }
                ],
                round: 1
            }
        })
        const state = table.hydrated
        expect(state.linkOwner('mcalester~paris')).toBe(RailroadId.MKT)
        expect(state.railroad(RailroadId.MKT).treasury).toBe(6)
        expect(state.railroad(RailroadId.MP).treasury).toBe(17)
        expect(state.cubesLeft(RailroadId.MKT)).toBe(11)
        expect(state.cubesLeft(RailroadId.MP)).toBe(14)
        expect(state.operation).toEqual({ railroadId: RailroadId.MKT, built: 1, bought: 1 })
        expect(state.sale).toBeUndefined()
        expect(state.machineState).toBe(MachineState.BuildingTrack)
        expect(state.activePlayerIds).toEqual(['ann'])
    })
})

describe('buying track (rules interpretations: buy price, a sale must leave the seller connected)', () => {
    it('refuses a sale that would cut the seller’s other links off from its home city', () => {
        const table = mktBuilding()
        table.setUp((state) => {
            state.links.push({ linkId: 'mcalester~sherman', railroadId: RailroadId.MP })
        })
        expect(() => offer(table, 'mcalester~paris', 3)).toThrow()
        offer(table, 'mcalester~sherman', 3)
        expect(table.state.machineState).toBe(MachineState.SaleNegotiation)
    })

    it('refuses a link out of the buyer’s reach and a link nobody owns', () => {
        const table = mktBuilding()
        expect(() => offer(table, 'paris~texarkana', 1)).toThrow()
        expect(() => offer(table, 'acme~plainview', 1)).toThrow()
        offer(table, 'mcalester~paris', 1)
        expect(table.state.machineState).toBe(MachineState.SaleNegotiation)
    })

    it('takes whole-dollar prices from $0 up to the buyer’s treasury, offer and counter alike', () => {
        const table = mktBuilding()
        expect(() => offer(table, 'mcalester~paris', 21)).toThrow()
        expect(() => offer(table, 'mcalester~paris', 2.5)).toThrow()
        expect(() => offer(table, 'mcalester~paris', -1)).toThrow()
        offer(table, 'mcalester~paris', 0)
        expect(() => table.play('rhys', { type: ActionType.CounterOffer, price: 21 })).toThrow()
        expect(() => table.play('rhys', { type: ActionType.CounterOffer, price: 0 })).toThrow()
        table.play('rhys', { type: ActionType.CounterOffer, price: 20 })
        expect(table.state.sale?.price).toBe(20)
    })

    it('refuses a fourth buy in one operation', () => {
        const table = mktBuilding()
        table.setUp((state) => {
            state.operation = { railroadId: RailroadId.MKT, built: 0, bought: 3 }
        })
        expect(table.validActions('ann')).not.toContain(ActionType.OfferPurchase)
        expect(() => offer(table, 'mcalester~paris', 1)).toThrow()
    })

    it('refuses a buyer with no track cube left', () => {
        const withCube = mktWithCubes(1)
        offer(withCube, 'mcalester~paris', 1)
        expect(withCube.state.machineState).toBe(MachineState.SaleNegotiation)

        const table = mktWithCubes(0)
        expect(table.hydrated.cubesLeft(RailroadId.MKT)).toBe(0)
        expect(table.validActions('ann')).not.toContain(ActionType.OfferPurchase)
        expect(() => offer(table, 'mcalester~paris', 1)).toThrow()
    })

    it('uses none of the three buys when the seller declines', () => {
        const table = mktBuilding()
        offer(table, 'mcalester~paris', 4)
        const [decline] = table.play('rhys', { type: ActionType.DeclineOffer })
        expect(decline).toMatchObject({
            metadata: {
                terms: {
                    buyerRailroadId: RailroadId.MKT,
                    sellerRailroadId: RailroadId.MP,
                    linkId: 'mcalester~paris',
                    price: 4
                }
            }
        })
        const state = table.hydrated
        expect(state.linkOwner('mcalester~paris')).toBe(RailroadId.MP)
        expect(state.operation?.bought).toBe(0)
        expect(state.sale).toBeUndefined()
        expect(state.machineState).toBe(MachineState.BuildingTrack)
        expect(state.activePlayerIds).toEqual(['ann'])
    })

    it('uses none of the three buys when the buyer withdraws after a counter', () => {
        const table = mktBuilding()
        offer(table, 'mcalester~paris', 4)
        table.play('rhys', { type: ActionType.CounterOffer, price: 12 })
        expect(() => table.play('ann', { type: ActionType.DeclineOffer })).toThrow()
        table.play('ann', { type: ActionType.WithdrawOffer })
        const state = table.hydrated
        expect(state.linkOwner('mcalester~paris')).toBe(RailroadId.MP)
        expect(state.railroad(RailroadId.MKT).treasury).toBe(20)
        expect(state.operation?.bought).toBe(0)
        expect(state.machineState).toBe(MachineState.BuildingTrack)
    })

    it('lets the seller accept the buyer’s offer as it stands', () => {
        const table = mktBuilding()
        offer(table, 'mcalester~paris', 4)
        expect(() => table.play('rhys', { type: ActionType.WithdrawOffer })).toThrow()
        table.play('rhys', { type: ActionType.AcceptOffer })
        const state = table.hydrated
        expect(state.linkOwner('mcalester~paris')).toBe(RailroadId.MKT)
        expect(state.railroad(RailroadId.MKT).treasury).toBe(16)
        expect(state.operation?.bought).toBe(1)
    })

    it('completes the sale in one action, at any price, when one President runs both railroads', () => {
        const table = mktBuilding()
        table.setUp((state) => {
            Object.assign(railroadData(state, RailroadId.MP), {
                owners: ['ann'],
                presidentId: 'ann'
            })
        })
        const processed = offer(table, 'mcalester~paris', 20)
        expect(processed).toHaveLength(1)
        expect(processed[0]).toMatchObject({
            metadata: {
                terms: { sellerRailroadId: RailroadId.MP, price: 20 },
                incomes: [{}, {}, { railroadId: RailroadId.MP, before: 8, after: 5 }, {}, {}, {}]
            }
        })
        const state = table.hydrated
        expect(state.linkOwner('mcalester~paris')).toBe(RailroadId.MKT)
        expect(state.railroad(RailroadId.MKT).treasury).toBe(0)
        expect(state.railroad(RailroadId.MP).treasury).toBe(28)
        expect(state.operation?.bought).toBe(1)
        expect(state.machineState).toBe(MachineState.BuildingTrack)
    })

    it('stops each side’s undo at the other side’s answer: the seller cannot reach past the buyer’s offer', () => {
        const table = mktBuilding()
        offer(table, 'mcalester~paris', 7)
        expect(latestPlayerUndoTarget(table.actions, 'ann')?.type).toBe(ActionType.OfferPurchase)
        table.play('rhys', { type: ActionType.CounterOffer, price: 9 })
        expect(playerUndoReach(table.actions, 'rhys')).toBe(indexOf(table, ActionType.CounterOffer))
        expect(latestPlayerUndoTarget(table.actions, 'ann')).toBeUndefined()
        table.play('ann', { type: ActionType.AcceptOffer })
        expect(latestPlayerUndoTarget(table.actions, 'rhys')).toBeUndefined()
        expect(playerUndoReach(table.actions, 'ann')).toBe(indexOf(table, ActionType.AcceptOffer))
    })
})
