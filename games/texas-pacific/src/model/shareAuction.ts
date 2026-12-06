import { PassableBidding, turnOrderFrom } from '@tabletop/common'
import type { RailroadId } from '../components/railroads.js'
import type { HydratedTexasPacificGameState, ShareAuctionKind } from './gameState.js'

// Initial auctions, Stock and the T&P opening: bidding runs clockwise from the opener.
export function openShareAuction(
    state: HydratedTexasPacificGameState,
    kind: ShareAuctionKind,
    railroadId: RailroadId,
    openerId: string
) {
    state.shareAuction = {
        kind,
        railroadId,
        bidding: PassableBidding.openWithoutBid(
            `${railroadId}-${state.actionCount}`,
            turnOrderFrom(state.seatOrder, openerId)
        )
    }
}
