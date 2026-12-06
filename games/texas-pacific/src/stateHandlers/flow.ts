import { OPENING_AUCTION_ORDER } from '../components/railroads.js'
import { MachineState } from '../definition/states.js'
import { ShareAuctionKind, type HydratedTexasPacificGameState } from '../model/gameState.js'
import { nextTurnEvent } from '../model/events.js'
import { sharesSold } from '../model/network.js'
import { openShareAuction, type ShareSale } from '../model/shareAuction.js'

export function afterSale(state: HydratedTexasPacificGameState, sale: ShareSale): MachineState {
    switch (sale.kind) {
        case ShareAuctionKind.Initial:
            return afterInitialSale(state, sale.buyerId)
        case ShareAuctionKind.Stock:
        case ShareAuctionKind.Opening:
            return afterDecision(state)
    }
}

// Initial auctions: whoever got the last certificate, bought or free, opens the next railroad's.
function afterInitialSale(state: HydratedTexasPacificGameState, buyerId: string): MachineState {
    const railroadId = OPENING_AUCTION_ORDER.find((id) => sharesSold(state.railroad(id)) === 0)
    if (railroadId === undefined) {
        return MachineState.ChoosingDecision
    }
    openShareAuction(state, ShareAuctionKind.Initial, railroadId, buyerId)
    return MachineState.ShareBidding
}

export function afterDecision(state: HydratedTexasPacificGameState): MachineState {
    return nextTurnEvent(state) === undefined ? endTurn(state) : MachineState.ResolvingEvents
}

// Turn: play passes to the player on the left.
export function endTurn(state: HydratedTexasPacificGameState): MachineState {
    state.turnManager.endTurn(state.actionCount)
    return MachineState.ChoosingDecision
}
