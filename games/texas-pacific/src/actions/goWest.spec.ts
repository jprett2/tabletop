import { describe, expect, it } from 'vitest'
import { ALBUQUERQUE, GALVESTON, type HexId } from '../components/map.js'
import { RailroadId } from '../components/railroads.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { dividendPerShare } from '../model/economy.js'
import { buildCost } from '../model/expansion.js'
import { cubesLeft, occupants } from '../model/network.js'
import { takeableRanches } from '../model/ranches.js'
import { ProceedsTo } from '../model/shareAuction.js'
import { holdings, openedTable, type Table } from '../testing/table.js'
import { HydratedGoWest } from './goWest.js'

// Beside Albuquerque, the northern West city: two plain hexes and a ranch.
const EAST_OF_ALBUQUERQUE = 'c01r01'
const NORTH_OF_THAT = 'c01r00'
const FARTHER_EAST = 'c02r01'
const RANCH_BELOW = 'c01r02'

function ghhOnTheWay(table: Table, track: HexId[], holders: string[] = [table.seat(0)]) {
    table.edit((state) => {
        const ghh = state.railroad(RailroadId.GHH)
        ghh.track = [GALVESTON, ...track]
        ghh.shares = holdings(...holders)
        ghh.treasury = 20
    })
}

function chooseTrack(table: Table, railroadId: RailroadId) {
    return table.act(table.active, { type: ActionType.ChooseTrack, railroadId })
}

function build(table: Table, hexId: HexId) {
    return table.act(table.active, { type: ActionType.BuildTrack, hexId })
}

function goWest(table: Table) {
    return table.act(table.active, { type: ActionType.GoWest })
}

function canGoWest(table: Table): boolean {
    return HydratedGoWest.canGoWest(table.hydrated, table.active)
}

describe('Go West (Go West)', () => {
    it('pays each holder the income divided by the certificates sold, rounded up, per certificate; the treasury and unused cubes leave the game', () => {
        const table = openedTable()
        const [dana, rhys] = [table.seat(0), table.seat(1)]
        ghhOnTheWay(table, [EAST_OF_ALBUQUERQUE], [dana, rhys])
        chooseTrack(table, RailroadId.GHH)
        build(table, ALBUQUERQUE)
        goWest(table)
        expect(table.lastAction()).toMatchObject({
            type: ActionType.GoWest,
            playerId: dana,
            metadata: {
                railroadId: RailroadId.GHH,
                income: 5,
                perShare: 3,
                payouts: [
                    { playerId: dana, railroadId: RailroadId.GHH, shares: 1, amount: 3 },
                    { playerId: rhys, railroadId: RailroadId.GHH, shares: 1, amount: 3 }
                ],
                treasuryToBank: 18,
                cubesRemoved: 10,
                built: [ALBUQUERQUE]
            }
        })
        expect(table.cash(dana)).toBe(30 - 3 + 3)
        expect(table.cash(rhys)).toBe(30 - 4 + 3)
        const ghh = table.hydrated.railroad(RailroadId.GHH)
        expect(ghh.wentWest).toBe(true)
        expect(ghh.treasury).toBe(0)
        expect(cubesLeft(ghh)).toBe(0)
        expect(ghh.track).toEqual([GALVESTON, EAST_OF_ALBUQUERQUE, ALBUQUERQUE])
    })

    it('after the second build of a decision ends it there, the third build lost (rulings: when Go West may be declared)', () => {
        const table = openedTable()
        ghhOnTheWay(table, [FARTHER_EAST])
        chooseTrack(table, RailroadId.GHH)
        build(table, EAST_OF_ALBUQUERQUE)
        expect(canGoWest(table)).toBe(false)
        build(table, ALBUQUERQUE)
        expect(canGoWest(table)).toBe(true)
        goWest(table)
        expect(table.lastAction()).toMatchObject({
            metadata: { built: [EAST_OF_ALBUQUERQUE, ALBUQUERQUE] }
        })
        expect(table.state.trackDecision).toBeUndefined()
        expect(table.state.machineState).toBe(MachineState.ChoosingDecision)
        expect(table.active).toBe(table.seat(1))
    })

    it('closes for the decision once the player builds again outside the West (rulings: when Go West may be declared)', () => {
        const table = openedTable()
        ghhOnTheWay(table, [EAST_OF_ALBUQUERQUE])
        chooseTrack(table, RailroadId.GHH)
        build(table, ALBUQUERQUE)
        build(table, NORTH_OF_THAT)
        expect(canGoWest(table)).toBe(false)
        expect(() => goWest(table)).toThrow('The railroad cannot Go West now')
        expect(table.state.machineState).toBe(MachineState.BuildingTrack)
    })

    it('stays open after a third build into the West, though no build is left (rulings: when Go West may be declared)', () => {
        const table = openedTable()
        ghhOnTheWay(table, [FARTHER_EAST])
        chooseTrack(table, RailroadId.GHH)
        build(table, NORTH_OF_THAT)
        build(table, EAST_OF_ALBUQUERQUE)
        build(table, ALBUQUERQUE)
        expect(table.state.machineState).toBe(MachineState.BuildingTrack)
        expect(table.active).toBe(table.seat(0))
        expect(canGoWest(table)).toBe(true)
        expect(() => build(table, 'c00r02')).toThrow('A Track Decision builds at most three track')
        goWest(table)
        expect(table.hydrated.railroad(RailroadId.GHH).wentWest).toBe(true)
    })

    it('may be declared before building in a later Track Decision for a railroad already in the West (rulings: when Go West may be declared)', () => {
        const table = openedTable()
        ghhOnTheWay(table, [EAST_OF_ALBUQUERQUE, ALBUQUERQUE])
        chooseTrack(table, RailroadId.GHH)
        expect(canGoWest(table)).toBe(true)
        goWest(table)
        expect(table.lastAction()).toMatchObject({ metadata: { built: [] } })
        expect(table.hydrated.railroad(RailroadId.GHH).wentWest).toBe(true)
    })

    it('may be declared after building elsewhere in a later Track Decision (rulings: when Go West may be declared)', () => {
        const table = openedTable()
        ghhOnTheWay(table, [EAST_OF_ALBUQUERQUE, ALBUQUERQUE])
        chooseTrack(table, RailroadId.GHH)
        build(table, NORTH_OF_THAT)
        expect(canGoWest(table)).toBe(true)
        goWest(table)
        expect(table.lastAction()).toMatchObject({ metadata: { built: [NORTH_OF_THAT] } })
    })

    it('is refused for a railroad that has not reached the West', () => {
        const table = openedTable()
        ghhOnTheWay(table, [])
        chooseTrack(table, RailroadId.GHH)
        expect(canGoWest(table)).toBe(false)
        expect(() => goWest(table)).toThrow('The railroad cannot Go West now')
    })
})

describe('a railroad gone West (Go West)', () => {
    function goneWest(holders: (table: Table) => string[], track: HexId[] = []): Table {
        const table = openedTable()
        ghhOnTheWay(table, [...track, EAST_OF_ALBUQUERQUE, ALBUQUERQUE], holders(table))
        chooseTrack(table, RailroadId.GHH)
        goWest(table)
        return table
    }

    it('is never offered a Track Decision again', () => {
        const table = goneWest((table) => [table.seat(0), table.seat(1)])
        expect(table.active).toBe(table.seat(1))
        expect(() => chooseTrack(table, RailroadId.GHH)).toThrow('That railroad has gone West')
    })

    it('still has its certificates auctioned, the price paid to the bank (rulings: which certificates Stock may offer)', () => {
        const table = goneWest((table) => [table.seat(0)])
        const buyer = table.seat(1)
        table.act(buyer, { type: ActionType.ChooseStock, railroadId: RailroadId.GHH, amount: 3 })
        while (table.state.machineState === MachineState.ShareBidding) table.pass()
        expect(table.lastAction()).toMatchObject({
            type: ActionType.AwardShare,
            metadata: { sale: { buyerId: buyer, price: 3, proceedsTo: ProceedsTo.Bank } }
        })
        expect(table.hydrated.railroad(RailroadId.GHH).treasury).toBe(0)
    })

    it('keeps its cubes on the map, counting toward build cost and takeable ranches (rulings: going West)', () => {
        const table = goneWest((table) => [table.seat(0)], [RANCH_BELOW])
        const state = table.hydrated
        expect(occupants(state, EAST_OF_ALBUQUERQUE)).toEqual([RailroadId.GHH])
        expect(buildCost(state, RailroadId.KATY, EAST_OF_ALBUQUERQUE)).toBe(4)
        expect(takeableRanches(state)).toContain(RANCH_BELOW)
    })

    it('keeps its income, so it still pays dividends (rulings: going West)', () => {
        const table = goneWest((table) => [table.seat(0)])
        expect(dividendPerShare(table.hydrated, RailroadId.GHH)).toBe(5)
    })
})
