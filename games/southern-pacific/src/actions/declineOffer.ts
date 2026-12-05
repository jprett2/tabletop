import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { SaleParty } from '../model/sale.js'
import { SaleTerms, pendingSaleTerms } from '../model/trackSales.js'
import { assertAwaitedPresident, isAwaitedPresident } from './negotiating.js'

export type DeclineOfferMetadata = Type.Static<typeof DeclineOfferMetadata>
export const DeclineOfferMetadata = Type.Object({
    terms: SaleTerms,
    round: Type.Number()
})

export type DeclineOffer = Type.Static<typeof DeclineOffer>
export const DeclineOffer = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.DeclineOffer),
            playerId: Type.String(),
            metadata: Type.Optional(DeclineOfferMetadata)
        })
    ])
)

export const DeclineOfferValidator = Compile(DeclineOffer)

export function isDeclineOffer(action?: GameAction): action is DeclineOffer {
    return action?.type === ActionType.DeclineOffer
}

// The seller's President refuses to sell; the buyer's way out is WithdrawOffer.
export class HydratedDeclineOffer
    extends HydratableAction<typeof DeclineOffer>
    implements DeclineOffer
{
    declare type: ActionType.DeclineOffer
    declare playerId: string
    declare metadata?: DeclineOfferMetadata

    constructor(data: DeclineOffer) {
        super(data, DeclineOfferValidator)
    }

    apply(state: HydratedSpGameState, _context?: MachineContext) {
        assertAwaitedPresident(state, this.playerId)
        assert(state.currentSale().awaiting === SaleParty.Seller, 'Only the seller declines')
        const terms = pendingSaleTerms(state)
        state.sale = undefined
        this.metadata = { terms, round: state.roundNumber() }
    }

    static canDecline(state: HydratedSpGameState, playerId: string): boolean {
        return isAwaitedPresident(state, playerId, SaleParty.Seller)
    }
}
