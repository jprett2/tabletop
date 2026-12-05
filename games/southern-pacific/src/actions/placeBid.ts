import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { placeShareBid } from '../model/shareAuctionRules.js'

export type PlaceBidMetadata = Type.Static<typeof PlaceBidMetadata>
export const PlaceBidMetadata = Type.Object({
    withdrawnPlayerIds: Type.Array(Type.String()),
    round: Type.Number()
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

    apply(state: HydratedSpGameState, _context?: MachineContext) {
        assert(Number.isSafeInteger(this.amount), 'Bids are whole dollars')
        assert(this.amount >= state.smallestBid(), 'A bid must beat the high bid')
        assert(
            this.amount <= state.getPlayerState(this.playerId).cash,
            'A bid cannot exceed your cash'
        )
        const withdrawnPlayerIds = placeShareBid(state, this.playerId, this.amount)
        this.metadata = { withdrawnPlayerIds, round: state.roundNumber() }
    }

    static canBid(state: HydratedSpGameState, playerId: string): boolean {
        return (
            state.auction !== undefined &&
            state.currentBidderId() === playerId &&
            state.getPlayerState(playerId).cash >= state.smallestBid()
        )
    }
}
