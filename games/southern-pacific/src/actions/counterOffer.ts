import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { SaleParty } from '../model/sale.js'
import { SaleTerms, isValidPrice, pendingSaleTerms } from '../model/trackSales.js'
import { assertAwaitedPresident, isAwaitedPresident } from './negotiating.js'

export type CounterOfferMetadata = Type.Static<typeof CounterOfferMetadata>
export const CounterOfferMetadata = Type.Object({
    terms: SaleTerms,
    round: Type.Number()
})

export type CounterOffer = Type.Static<typeof CounterOffer>
export const CounterOffer = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.CounterOffer),
            playerId: Type.String(),
            metadata: Type.Optional(CounterOfferMetadata),
            price: Type.Number()
        })
    ])
)

export const CounterOfferValidator = Compile(CounterOffer)

export function isCounterOffer(action?: GameAction): action is CounterOffer {
    return action?.type === ActionType.CounterOffer
}

// The President answering names a new price, and the other President answers it in turn.
export class HydratedCounterOffer
    extends HydratableAction<typeof CounterOffer>
    implements CounterOffer
{
    declare type: ActionType.CounterOffer
    declare playerId: string
    declare metadata?: CounterOfferMetadata
    declare price: number

    constructor(data: CounterOffer) {
        super(data, CounterOfferValidator)
    }

    apply(state: HydratedSpGameState, _context?: MachineContext) {
        assertAwaitedPresident(state, this.playerId)
        const sale = state.currentSale()
        assert(isValidPrice(state, this.price), 'The price must be whole dollars the buyer can pay')
        assert(this.price !== sale.price, 'A counter-offer names a new price')
        sale.price = this.price
        sale.awaiting = sale.awaiting === SaleParty.Seller ? SaleParty.Buyer : SaleParty.Seller
        this.metadata = { terms: pendingSaleTerms(state), round: state.roundNumber() }
    }

    // Some other price is open whenever the buyer's treasury holds at least $1.
    static canCounter(state: HydratedSpGameState, playerId: string): boolean {
        return (
            isAwaitedPresident(state, playerId) &&
            state.railroad(state.operatingRailroadId()).treasury > 0
        )
    }
}
