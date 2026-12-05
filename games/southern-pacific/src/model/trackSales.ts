import * as Type from 'typebox'
import { assert, assertExists } from '@tabletop/common'
import { RailroadId } from '../maps/types.js'
import type { HydratedSpGameState } from './gameState.js'
import { type IncomeChange, incomeChanges } from './income.js'
import { SaleParty } from './sale.js'

// A track sale as it stands: the operating railroad buys a link from the railroad that owns it.
export type SaleTerms = Type.Static<typeof SaleTerms>
export const SaleTerms = Type.Object({
    buyerRailroadId: Type.Enum(RailroadId),
    sellerRailroadId: Type.Enum(RailroadId),
    linkId: Type.String(),
    price: Type.Number()
})

export function sellerRailroadId(state: HydratedSpGameState, linkId: string): RailroadId {
    const owner = state.linkOwner(linkId)
    assertExists(owner, `Track link ${linkId} has no owner to sell it`)
    return owner
}

export function saleTerms(state: HydratedSpGameState, linkId: string, price: number): SaleTerms {
    return {
        buyerRailroadId: state.operatingRailroadId(),
        sellerRailroadId: sellerRailroadId(state, linkId),
        linkId,
        price
    }
}

export function pendingSaleTerms(state: HydratedSpGameState): SaleTerms {
    const sale = state.currentSale()
    return saleTerms(state, sale.linkId, sale.price)
}

// The President of one side of the pending sale.
export function salePartyPresidentId(state: HydratedSpGameState, party: SaleParty): string {
    const terms = pendingSaleTerms(state)
    return state.presidentId(
        party === SaleParty.Buyer ? terms.buyerRailroadId : terms.sellerRailroadId
    )
}

export function awaitedPresidentId(state: HydratedSpGameState): string {
    return salePartyPresidentId(state, state.currentSale().awaiting)
}

// A price is a whole number of dollars the buyer's treasury can pay.
export function isValidPrice(state: HydratedSpGameState, price: number): boolean {
    return (
        Number.isSafeInteger(price) &&
        price >= 0 &&
        price <= state.railroad(state.operatingRailroadId()).treasury
    )
}

// The buyer's cube replaces the seller's, which goes back to the seller, and the price moves
// from the buyer's treasury to the seller's; the sale counts as one of the buyer's buys.
export function completeSale(state: HydratedSpGameState, terms: SaleTerms): IncomeChange[] {
    assert(state.saleKeepsConnected(terms.linkId), 'The sale would cut the seller apart')
    assert(state.cubesLeft(terms.buyerRailroadId) > 0, 'The buyer has no track cube left')
    assert(isValidPrice(state, terms.price), 'The buyer cannot pay that price')
    const before = state.incomes()
    const built = state.links.find((candidate) => candidate.linkId === terms.linkId)
    assertExists(built, `Track link ${terms.linkId} is not built`)
    built.railroadId = terms.buyerRailroadId
    state.railroad(terms.buyerRailroadId).treasury -= terms.price
    state.railroad(terms.sellerRailroadId).treasury += terms.price
    state.currentOperation().bought += 1
    state.sale = undefined
    return incomeChanges(before, state.incomes())
}
