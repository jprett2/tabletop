import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { RailroadId } from '../maps/types.js'
import { AuctionKind } from '../model/auction.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { openShareAuction } from '../model/shareAuctionRules.js'
import { assertOperatingPresident, isOperatingPresident } from './operating.js'

export type OfferStockMetadata = Type.Static<typeof OfferStockMetadata>
export const OfferStockMetadata = Type.Object({
    round: Type.Number()
})

export type OfferStock = Type.Static<typeof OfferStock>
export const OfferStock = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.OfferStock),
            playerId: Type.String(),
            metadata: Type.Optional(OfferStockMetadata),
            railroadId: Type.Enum(RailroadId)
        })
    ])
)

export const OfferStockValidator = Compile(OfferStock)

export function isOfferStock(action?: GameAction): action is OfferStock {
    return action?.type === ActionType.OfferStock
}

export class HydratedOfferStock extends HydratableAction<typeof OfferStock> implements OfferStock {
    declare type: ActionType.OfferStock
    declare playerId: string
    declare metadata?: OfferStockMetadata
    declare railroadId: RailroadId

    constructor(data: OfferStock) {
        super(data, OfferStockValidator)
    }

    // The President offers one unsold share of the operating railroad and opens its auction.
    apply(state: HydratedSpGameState, _context?: MachineContext) {
        assertOperatingPresident(state, this.playerId, this.railroadId)
        assert(state.auction === undefined, 'A share is already being auctioned')
        assert(state.unsoldShares(this.railroadId) > 0, 'The railroad has no unsold share')
        openShareAuction(state, {
            kind: AuctionKind.OfferStock,
            railroadId: this.railroadId,
            openerId: this.playerId
        })
        this.metadata = { round: state.roundNumber() }
    }

    static canOffer(state: HydratedSpGameState, playerId: string): boolean {
        return (
            isOperatingPresident(state, playerId) &&
            state.unsoldShares(state.operatingRailroadId()) > 0
        )
    }
}
