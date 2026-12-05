import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { SaleParty } from '../model/sale.js'
import { SaleTerms, pendingSaleTerms } from '../model/trackSales.js'
import { assertAwaitedPresident, isAwaitedPresident } from './negotiating.js'

export type WithdrawOfferMetadata = Type.Static<typeof WithdrawOfferMetadata>
export const WithdrawOfferMetadata = Type.Object({
    terms: SaleTerms,
    round: Type.Number()
})

export type WithdrawOffer = Type.Static<typeof WithdrawOffer>
export const WithdrawOffer = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.WithdrawOffer),
            playerId: Type.String(),
            metadata: Type.Optional(WithdrawOfferMetadata)
        })
    ])
)

export const WithdrawOfferValidator = Compile(WithdrawOffer)

export function isWithdrawOffer(action?: GameAction): action is WithdrawOffer {
    return action?.type === ActionType.WithdrawOffer
}

// The buyer's President gives up the purchase when a counter-offer comes back.
export class HydratedWithdrawOffer
    extends HydratableAction<typeof WithdrawOffer>
    implements WithdrawOffer
{
    declare type: ActionType.WithdrawOffer
    declare playerId: string
    declare metadata?: WithdrawOfferMetadata

    constructor(data: WithdrawOffer) {
        super(data, WithdrawOfferValidator)
    }

    apply(state: HydratedSpGameState, _context?: MachineContext) {
        assertAwaitedPresident(state, this.playerId)
        assert(state.currentSale().awaiting === SaleParty.Buyer, 'Only the buyer withdraws')
        const terms = pendingSaleTerms(state)
        state.sale = undefined
        this.metadata = { terms, round: state.roundNumber() }
    }

    static canWithdraw(state: HydratedSpGameState, playerId: string): boolean {
        return isAwaitedPresident(state, playerId, SaleParty.Buyer)
    }
}
