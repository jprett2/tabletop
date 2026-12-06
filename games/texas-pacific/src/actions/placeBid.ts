import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import {
    GameAction,
    HydratableAction,
    MachineContext,
    assert,
    assertExists
} from '@tabletop/common'
import { RailroadId } from '../components/railroads.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'
import { bidRefusal, placeShareBid, smallestBid } from '../model/shareAuction.js'

export type PlaceBidMetadata = Type.Static<typeof PlaceBidMetadata>
export const PlaceBidMetadata = Type.Object({
    railroadId: Type.Enum(RailroadId),
    withdrawnPlayerIds: Type.Array(Type.String())
})

export type PlaceBid = Type.Static<typeof PlaceBid>
export const PlaceBid = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.PlaceBid),
            playerId: Type.String(),
            metadata: Type.Optional(PlaceBidMetadata),
            amount: Type.Number()
        })
    ])
)

export const PlaceBidValidator = Compile(PlaceBid)

export function isPlaceBid(action?: GameAction): action is PlaceBid {
    return action?.type === ActionType.PlaceBid
}

export class HydratedPlaceBid extends HydratableAction<typeof PlaceBid> implements PlaceBid {
    declare type: ActionType.PlaceBid
    declare playerId: string
    declare metadata?: PlaceBidMetadata
    declare amount: number

    constructor(data: PlaceBid) {
        super(data, PlaceBidValidator)
    }

    // Rulings, bidding: whole dollars, at least the smallest bid, never above the cash.
    apply(state: HydratedTexasPacificGameState, _context?: MachineContext) {
        const auction = state.shareAuction
        assertExists(auction, 'No certificate is up for auction')
        assert(state.bidding().currentBidderId === this.playerId, 'It is not your bid')
        const refusal = bidRefusal(
            this.amount,
            smallestBid(state),
            state.getPlayerState(this.playerId).cash
        )
        if (refusal !== undefined) throw new Error(refusal)
        const withdrawnPlayerIds = placeShareBid(state, this.playerId, this.amount)
        this.metadata = { railroadId: auction.railroadId, withdrawnPlayerIds }
    }

    static canBid(state: HydratedTexasPacificGameState, playerId: string): boolean {
        return (
            state.shareAuction !== undefined &&
            state.bidding().currentBidderId === playerId &&
            state.getPlayerState(playerId).cash >= smallestBid(state)
        )
    }
}
