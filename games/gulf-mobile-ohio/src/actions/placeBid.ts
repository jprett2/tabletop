import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ActionType } from '../definition/actions.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { minimumBid, placeShareBid } from '../rules/auction.js'
import { ActionTurn, turnNumber } from '../rules/turns.js'

export type PlaceBidRefusal = 'no-auction' | 'not-your-bid' | 'too-low' | 'over-cash'

export type PlaceBidVerdict = { legal: true } | { legal: false; reason: PlaceBidRefusal }

export type PlaceBidMetadata = Type.Static<typeof PlaceBidMetadata>
export const PlaceBidMetadata = Type.Object({
    turn: ActionTurn,
    // The players whose cash could not beat this bid, out of the auction at once.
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
            amount: Type.Integer({ minimum: 0 })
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

    // An auction: the player whose bid it is opens at $0 or more or raises by $1 or more, never
    // past their cash (rules-interpretations: Auction order, Bid limit).
    verdict(state: HydratedGulfMobileOhioGameState): PlaceBidVerdict {
        if (state.auction === undefined) {
            return { legal: false, reason: 'no-auction' }
        }
        const bidding = state.bidding()
        if (bidding.currentBidderId !== this.playerId) {
            return { legal: false, reason: 'not-your-bid' }
        }
        if (this.amount < minimumBid(bidding)) {
            return { legal: false, reason: 'too-low' }
        }
        if (this.amount > state.getPlayerState(this.playerId).cash) {
            return { legal: false, reason: 'over-cash' }
        }
        return { legal: true }
    }

    apply(state: HydratedGulfMobileOhioGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`${this.playerId} cannot bid $${this.amount}: ${verdict.reason}`)
        }
        const withdrawnPlayerIds = placeShareBid(state, this.playerId, this.amount)
        this.metadata = { turn: turnNumber(state), withdrawnPlayerIds }
    }

    // Offered to the player whose bid it is; the opener can always bid $0.
    static canBid(state: HydratedGulfMobileOhioGameState, playerId: string): boolean {
        if (state.auction === undefined) {
            return false
        }
        const bidding = state.bidding()
        return (
            bidding.currentBidderId === playerId &&
            state.getPlayerState(playerId).cash >= minimumBid(bidding)
        )
    }
}
