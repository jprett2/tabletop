import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { RailroadId } from '../maps/types.js'
import { BUYS_PER_OPERATION } from '../model/economy.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { IncomeChange } from '../model/income.js'
import { SaleParty } from '../model/sale.js'
import { SaleTerms, completeSale, isValidPrice, saleTerms } from '../model/trackSales.js'
import { assertOperatingPresident, isOperatingPresident } from './operating.js'

export type OfferPurchaseMetadata = Type.Static<typeof OfferPurchaseMetadata>
export const OfferPurchaseMetadata = Type.Object({
    terms: SaleTerms,
    // Present when one President runs both railroads, so the offer completes the sale.
    incomes: Type.Optional(Type.Array(IncomeChange)),
    round: Type.Number()
})

export type OfferPurchase = Type.Static<typeof OfferPurchase>
export const OfferPurchase = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.OfferPurchase),
            playerId: Type.String(),
            metadata: Type.Optional(OfferPurchaseMetadata),
            railroadId: Type.Enum(RailroadId),
            linkId: Type.String(),
            price: Type.Number()
        })
    ])
)

export const OfferPurchaseValidator = Compile(OfferPurchase)

export function isOfferPurchase(action?: GameAction): action is OfferPurchase {
    return action?.type === ActionType.OfferPurchase
}

export class HydratedOfferPurchase
    extends HydratableAction<typeof OfferPurchase>
    implements OfferPurchase
{
    declare type: ActionType.OfferPurchase
    declare playerId: string
    declare metadata?: OfferPurchaseMetadata
    declare railroadId: RailroadId
    declare linkId: string
    declare price: number

    constructor(data: OfferPurchase) {
        super(data, OfferPurchaseValidator)
    }

    // The buyer's President offers a price for another railroad's link; the seller's President
    // answers, unless the same player runs both railroads and the sale is made at once.
    apply(state: HydratedSpGameState, _context?: MachineContext) {
        assert(state.machineState === MachineState.BuildingTrack, 'Track is not being bought')
        assertOperatingPresident(state, this.playerId, this.railroadId)
        assert(
            HydratedOfferPurchase.buysLeft(state) > 0,
            `A railroad buys at most ${BUYS_PER_OPERATION} links an operation`
        )
        assert(
            state.buyableLinks(this.railroadId).includes(this.linkId),
            'That link cannot be bought'
        )
        assert(isValidPrice(state, this.price), 'The price must be whole dollars the buyer can pay')
        const terms = saleTerms(state, this.linkId, this.price)
        const round = state.roundNumber()
        if (state.presidentId(terms.sellerRailroadId) === this.playerId) {
            this.metadata = { terms, incomes: completeSale(state, terms), round }
            return
        }
        state.sale = { linkId: this.linkId, price: this.price, awaiting: SaleParty.Seller }
        this.metadata = { terms, round }
    }

    static canOffer(state: HydratedSpGameState, playerId: string): boolean {
        return (
            isOperatingPresident(state, playerId) &&
            HydratedOfferPurchase.buysLeft(state) > 0 &&
            state.buyableLinks(state.operatingRailroadId()).length > 0
        )
    }

    static buysLeft(state: HydratedSpGameState): number {
        return BUYS_PER_OPERATION - state.currentOperation().bought
    }
}
