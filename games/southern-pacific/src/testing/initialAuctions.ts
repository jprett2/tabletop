import { assertExists } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { RailroadId } from '../maps/types.js'
import { Table } from './table.js'

// Who wins each initial auction, at what price, and which home link they build for free (left
// out when only one is free, as it is then built without asking).
export type InitialSale = {
    railroadId: RailroadId
    winnerId: string
    price: number
    linkId?: string
}

// A four-player opening, seats Dana, Rhys, Ann and Tovah: the SP goes as in the initial auction
// example. Afterwards Dana, Rhys, Ann and Tovah hold $15, $15, $5 and $6.
export const OPENING: readonly InitialSale[] = [
    { railroadId: RailroadId.SP, winnerId: 'tovah', price: 16, linkId: 'beaumont~houston' },
    { railroadId: RailroadId.TP, winnerId: 'dana', price: 10, linkId: 'marshall~tyler' },
    { railroadId: RailroadId.MP, winnerId: 'rhys', price: 8, linkId: 'paris~texarkana' },
    { railroadId: RailroadId.MKT, winnerId: 'ann', price: 20, linkId: 'mcalester~oklahoma-city' },
    { railroadId: RailroadId.SLSF, winnerId: 'tovah', price: 3, linkId: 'fort-smith~tulsa' },
    { railroadId: RailroadId.GHH, winnerId: 'rhys', price: 2, linkId: 'galveston~houston' }
]

// A four-player table at the start of the first round, after the opening above.
export function firstRound(): Table {
    const table = new Table(4)
    playInitialAuctions(table, OPENING)
    return table
}

// Plays the initial auctions: the winner bids the price (the opener opens at $0 when someone
// else wins, so that price must be at least $1) and everyone else passes.
export function playInitialAuctions(table: Table, sales: readonly InitialSale[]) {
    for (const sale of sales) {
        playInitialAuction(table, sale)
    }
}

function playInitialAuction(table: Table, sale: InitialSale) {
    let winnerBid = false
    while (table.state.machineState === MachineState.InitialAuction) {
        const auction = table.state.auction
        assertExists(auction, 'An initial auction is open')
        if (auction.railroadId !== sale.railroadId) {
            throw new Error(`The ${auction.railroadId} auction is open, not the ${sale.railroadId}`)
        }
        const [bidderId] = table.state.activePlayerIds
        if (bidderId === sale.winnerId && !winnerBid) {
            table.play(bidderId, { type: ActionType.PlaceBid, amount: sale.price })
            winnerBid = true
        } else if (auction.bidding.highBid === undefined) {
            table.play(bidderId, { type: ActionType.PlaceBid, amount: 0 })
        } else {
            table.play(bidderId, { type: ActionType.PassBid })
        }
    }
    if (table.state.machineState === MachineState.FreeBuild && sale.linkId !== undefined) {
        table.play(sale.winnerId, {
            type: ActionType.BuildTrack,
            railroadId: sale.railroadId,
            linkId: sale.linkId
        })
    }
}
