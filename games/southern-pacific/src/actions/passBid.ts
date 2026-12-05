import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { mayPass, passShareBid } from '../model/shareAuctionRules.js'

export type PassBidMetadata = Type.Static<typeof PassBidMetadata>
export const PassBidMetadata = Type.Object({
    round: Type.Number()
})

export type PassBid = Type.Static<typeof PassBid>
export const PassBid = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.PassBid),
            playerId: Type.String(),
            metadata: Type.Optional(PassBidMetadata)
        })
    ])
)

export const PassBidValidator = Compile(PassBid)

export function isPassBid(action?: GameAction): action is PassBid {
    return action?.type === ActionType.PassBid
}

export class HydratedPassBid extends HydratableAction<typeof PassBid> implements PassBid {
    declare type: ActionType.PassBid
    declare playerId: string
    declare metadata?: PassBidMetadata

    constructor(data: PassBid) {
        super(data, PassBidValidator)
    }

    apply(state: HydratedSpGameState, _context?: MachineContext) {
        assert(mayPass(state), 'The opener must open the bidding')
        passShareBid(state, this.playerId)
        this.metadata = { round: state.roundNumber() }
    }

    static canPass(state: HydratedSpGameState, playerId: string): boolean {
        return state.auction !== undefined && state.currentBidderId() === playerId && mayPass(state)
    }
}
