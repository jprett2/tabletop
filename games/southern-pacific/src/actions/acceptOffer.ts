import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { IncomeChange } from '../model/income.js'
import { SaleTerms, completeSale, pendingSaleTerms } from '../model/trackSales.js'
import { assertAwaitedPresident, isAwaitedPresident } from './negotiating.js'

export type AcceptOfferMetadata = Type.Static<typeof AcceptOfferMetadata>
export const AcceptOfferMetadata = Type.Object({
    terms: SaleTerms,
    incomes: Type.Array(IncomeChange),
    round: Type.Number()
})

export type AcceptOffer = Type.Static<typeof AcceptOffer>
export const AcceptOffer = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.AcceptOffer),
            playerId: Type.String(),
            metadata: Type.Optional(AcceptOfferMetadata)
        })
    ])
)

export const AcceptOfferValidator = Compile(AcceptOffer)

export function isAcceptOffer(action?: GameAction): action is AcceptOffer {
    return action?.type === ActionType.AcceptOffer
}

// Either President accepts the price the other named, and the sale is made.
export class HydratedAcceptOffer
    extends HydratableAction<typeof AcceptOffer>
    implements AcceptOffer
{
    declare type: ActionType.AcceptOffer
    declare playerId: string
    declare metadata?: AcceptOfferMetadata

    constructor(data: AcceptOffer) {
        super(data, AcceptOfferValidator)
    }

    apply(state: HydratedSpGameState, _context?: MachineContext) {
        assertAwaitedPresident(state, this.playerId)
        const terms = pendingSaleTerms(state)
        this.metadata = { terms, incomes: completeSale(state, terms), round: state.roundNumber() }
    }

    static canAccept(state: HydratedSpGameState, playerId: string): boolean {
        return isAwaitedPresident(state, playerId)
    }
}
