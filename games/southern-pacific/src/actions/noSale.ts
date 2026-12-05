import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import {
    GameAction,
    HydratableAction,
    MachineContext,
    assert,
    assertExists
} from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { RailroadId } from '../maps/types.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { auctionUnsold } from '../model/shareAuctionRules.js'

export type NoSaleMetadata = Type.Static<typeof NoSaleMetadata>
export const NoSaleMetadata = Type.Object({
    railroadId: Type.Enum(RailroadId),
    offererId: Type.String(),
    round: Type.Number()
})

export type NoSale = Type.Static<typeof NoSale>
export const NoSale = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.NoSale),
            metadata: Type.Optional(NoSaleMetadata)
        })
    ])
)

export const NoSaleValidator = Compile(NoSale)

export function isNoSale(action?: GameAction): action is NoSale {
    return action?.type === ActionType.NoSale
}

// A Bull Market share nobody bid on, the offerer included, stays unsold.
export class HydratedNoSale extends HydratableAction<typeof NoSale> implements NoSale {
    declare type: ActionType.NoSale
    declare metadata?: NoSaleMetadata

    constructor(data: NoSale) {
        super(data, NoSaleValidator)
    }

    apply(state: HydratedSpGameState, _context?: MachineContext) {
        const auction = state.auction
        assertExists(auction, 'No auction in progress')
        assert(auctionUnsold(state), 'Someone bid on the share')
        const offererId = auction.bidding.auctioneerId
        assertExists(offererId, 'A Bull Market share has an offerer')
        state.auction = undefined
        this.metadata = { railroadId: auction.railroadId, offererId, round: state.roundNumber() }
    }
}
