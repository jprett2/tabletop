import { GameAction, HydratableAction, type MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { IBERIAN_MAP } from '../data/iberianMap.js'
import { BUSINESS_INTERESTS, CardId } from '../data/cards.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'
import { businessInterest, cardClosedTo, purchaseRefusal } from '../rules/businessInterests.js'
import { hasCubeIn } from '../rules/railways.js'
import { RoundNumber } from './round.js'

export type PurchaseInterestMetadata = Type.Static<typeof PurchaseInterestMetadata>
export const PurchaseInterestMetadata = Type.Object({
    round: RoundNumber,
    price: Type.Integer({ minimum: 0 }),
    loansTaken: Type.Integer({ minimum: 0 }),
    // The buyer already had a cube in the card's hex, so it paid at once.
    redeemed: Type.Boolean(),
    // The card's hex was already full without the buyer, so it turned face down unpaid.
    dead: Type.Boolean(),
    incomeGained: Type.Integer({ minimum: 0 }),
    incomeMarkersTaken: Type.Integer({ minimum: 0 })
})

export type PurchaseInterest = Type.Static<typeof PurchaseInterest>
export const PurchaseInterest = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.PurchaseInterest),
            playerId: Type.String(),
            metadata: Type.Optional(PurchaseInterestMetadata),
            cardId: CardId
        })
    ])
)

export const PurchaseInterestValidator = Compile(PurchaseInterest)

export function isPurchaseInterest(action?: GameAction): action is PurchaseInterest {
    return action?.type === ActionType.PurchaseInterest
}

// One card a Purchase (rules-interpretations.md, Business Interests).
export class HydratedPurchaseInterest
    extends HydratableAction<typeof PurchaseInterest>
    implements PurchaseInterest
{
    declare type: ActionType.PurchaseInterest
    declare playerId: string
    declare metadata?: PurchaseInterestMetadata
    declare cardId: CardId

    constructor(data: PurchaseInterest) {
        super(data, PurchaseInterestValidator)
    }

    apply(state: HydratedIberianRailwaysGameState, _context?: MachineContext) {
        const refusal = HydratedPurchaseInterest.refusal(state, this.playerId, this.cardId)
        if (refusal) {
            throw new Error(`${this.playerId} may not buy ${this.cardId}: ${refusal}`)
        }
        const card = businessInterest(this.cardId)
        const loansTaken = state.pay(this.playerId, card.value)
        const redeemed = hasCubeIn(state.track, card.hexId, this.playerId)
        const dead = cardClosedTo(IBERIAN_MAP, state.track, card, this.playerId)
        state.cards[this.cardId] = { playerId: this.playerId, faceUp: !redeemed && !dead }
        const raise = state.raiseIncome(this.playerId, redeemed ? card.value : 0)
        this.metadata = {
            round: state.currentRoundNumber(),
            price: card.value,
            loansTaken,
            redeemed,
            dead,
            incomeGained: raise.gained,
            incomeMarkersTaken: raise.markersTaken
        }
    }

    static canPurchase(state: HydratedIberianRailwaysGameState, playerId: string): boolean {
        return BUSINESS_INTERESTS.some(
            (card) => HydratedPurchaseInterest.refusal(state, playerId, card.id) === undefined
        )
    }

    private static refusal(
        state: HydratedIberianRailwaysGameState,
        playerId: string,
        cardId: CardId
    ) {
        const buyer = state.getPlayerState(playerId)
        return purchaseRefusal(state.cards, buyer, cardId)
    }
}
