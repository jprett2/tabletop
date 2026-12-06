import { describe, expect, it } from 'vitest'
import { RailroadId } from '../components/railroads.js'
import { Decision } from '../components/rules.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { ShareAuctionKind } from '../model/gameState.js'
import { ProceedsTo } from '../model/shareAuction.js'
import { holdings, openedTable, type Table } from '../testing/table.js'
import { HydratedChooseStock } from './chooseStock.js'

function chooseStock(table: Table, railroadId: RailroadId, amount: number) {
    return table.act(table.active, { type: ActionType.ChooseStock, railroadId, amount })
}

function passOthers(table: Table) {
    while (table.state.machineState === MachineState.ShareBidding) table.pass()
}

describe('the Stock Decision (Stock)', () => {
    it('moves the Stock marker and opens the auction with the chooser’s bid', () => {
        const table = openedTable()
        const [chooser, next] = [table.seat(0), table.seat(1)]
        chooseStock(table, RailroadId.MP, 4)
        expect(table.state.decisions[Decision.Stock]).toBe(1)
        expect(table.lastAction()).toMatchObject({
            type: ActionType.ChooseStock,
            metadata: { marker: 1, minimum: 3, withdrawnPlayerIds: [] }
        })
        expect(table.state.machineState).toBe(MachineState.ShareBidding)
        expect(table.state.shareAuction).toMatchObject({
            kind: ShareAuctionKind.Stock,
            railroadId: RailroadId.MP,
            bidding: { auctioneerId: chooser, highBid: 4 }
        })
        expect(table.active).toBe(next)
        expect(() => table.bid(4)).toThrow('The bid must be at least $5')
    })

    it('sells to the chooser at the opening bid when everyone else passes: no free certificate', () => {
        const table = openedTable()
        const [chooser, mpHolder, next] = [table.seat(0), table.seat(2), table.seat(1)]
        chooseStock(table, RailroadId.MP, 4)
        passOthers(table)
        expect(table.lastAction()).toMatchObject({
            type: ActionType.AwardShare,
            metadata: {
                sale: {
                    railroadId: RailroadId.MP,
                    kind: ShareAuctionKind.Stock,
                    buyerId: chooser,
                    price: 4,
                    proceedsTo: ProceedsTo.Treasury
                }
            }
        })
        const mp = table.hydrated.railroad(RailroadId.MP)
        expect(mp.shares).toEqual(holdings(mpHolder, chooser))
        expect(mp.treasury).toBe(5 + 4)
        expect(table.cash(chooser)).toBe(30 - 3 - 4)
        expect(table.state.machineState).toBe(MachineState.ChoosingDecision)
        expect(table.hydrated.turnPlayerId()).toBe(next)
    })

    it('cannot be chosen without an opening bid (rulings: Stock is a must-act Decision)', () => {
        const table = openedTable()
        const chooser = table.active
        expect(() =>
            table.act(chooser, { type: ActionType.ChooseStock, railroadId: RailroadId.MP })
        ).toThrow()
        expect(table.state.decisions[Decision.Stock]).toBe(0)
        expect(table.state.machineState).toBe(MachineState.ChoosingDecision)
        expect(table.active).toBe(chooser)
    })

    it('refuses an opening bid below the minimum or above the chooser’s cash', () => {
        const table = openedTable()
        expect(() => chooseStock(table, RailroadId.MP, 2)).toThrow('The bid must be at least $3')
        expect(() => chooseStock(table, RailroadId.MP, 28)).toThrow(
            'A bid cannot be more than your cash'
        )
        expect(() => chooseStock(table, RailroadId.MP, 3.5)).toThrow('Bids are whole dollars')
        expect(table.state.decisions[Decision.Stock]).toBe(0)
    })

    it('refuses a railroad whose certificates are all sold', () => {
        const table = openedTable()
        table.edit((state) => {
            state.railroad(RailroadId.GHH).shares = holdings(table.seat(0), table.seat(1))
        })
        expect(() => chooseStock(table, RailroadId.GHH, 5)).toThrow(
            'That railroad has no unsold certificate'
        )
    })

    it('refuses the T&P’s certificate before the T&P opens (rulings: which certificates Stock may offer)', () => {
        const table = openedTable()
        expect(() => chooseStock(table, RailroadId.TP, 5)).toThrow('The T&P has not opened')
    })

    it('allows a railroad the chooser holds nothing of (rulings: which certificates Stock may offer)', () => {
        const table = openedTable()
        const [chooser, spHolder] = [table.seat(0), table.seat(3)]
        chooseStock(table, RailroadId.SP, 3)
        passOthers(table)
        expect(table.hydrated.railroad(RailroadId.SP).shares).toEqual(holdings(spHolder, chooser))
    })

    it('allows a railroad gone West, its price paid to the bank (rulings: which certificates Stock may offer)', () => {
        const table = openedTable()
        const chooser = table.seat(0)
        table.edit((state) => {
            const katy = state.railroad(RailroadId.KATY)
            katy.wentWest = true
            katy.treasury = 0
        })
        chooseStock(table, RailroadId.KATY, 2)
        passOthers(table)
        expect(table.lastAction()).toMatchObject({
            type: ActionType.AwardShare,
            metadata: { sale: { buyerId: chooser, price: 2, proceedsTo: ProceedsTo.Bank } }
        })
        expect(table.hydrated.railroad(RailroadId.KATY).treasury).toBe(0)
        expect(table.cash(chooser)).toBe(30 - 3 - 2)
    })

    it('is not offered when the chooser can afford no offerable certificate’s minimum (rulings: Stock is a must-act Decision)', () => {
        const table = openedTable()
        const chooser = table.seat(0)
        expect(HydratedChooseStock.canChooseStock(table.hydrated, chooser)).toBe(true)
        table.edit((state) => {
            state.getPlayerState(chooser).cash = 1
        })
        expect(HydratedChooseStock.canChooseStock(table.hydrated, chooser)).toBe(false)
        expect(HydratedChooseStock.canChooseStock(table.hydrated, table.seat(1))).toBe(false)
    })

    it('cannot be taken once its marker is in End', () => {
        const table = openedTable()
        table.edit((state) => {
            state.decisions[Decision.Stock] = 3
        })
        expect(HydratedChooseStock.canChooseStock(table.hydrated, table.seat(0))).toBe(false)
        expect(() => chooseStock(table, RailroadId.MP, 4)).toThrow('The Stock marker is in End')
    })
})
