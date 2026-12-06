import { GameAction, HydratableAction, type MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RULE_TABLES } from '../data/ruleTables.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'
import { interestPayment } from '../rules/money.js'
import { RoundNumber } from './round.js'

export type PayInterestMetadata = Type.Static<typeof PayInterestMetadata>
export const PayInterestMetadata = Type.Object({
    round: RoundNumber,
    interest: Type.Integer({ minimum: 0 }),
    loansTaken: Type.Integer({ minimum: 0 }),
    paid: Type.Integer({ minimum: 0 }),
    unpaid: Type.Integer({ minimum: 0 })
})

export type PayInterest = Type.Static<typeof PayInterest>
export const PayInterest = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.PayInterest),
            playerId: Type.String(),
            metadata: Type.Optional(PayInterestMetadata)
        })
    ])
)

export const PayInterestValidator = Compile(PayInterest)

export function isPayInterest(action?: GameAction): action is PayInterest {
    return action?.type === ActionType.PayInterest
}

// The turn player pays the interest on their loans, taking loans for what cash cannot cover
// (rules-interpretations.md, Interest).
export class HydratedPayInterest
    extends HydratableAction<typeof PayInterest>
    implements PayInterest
{
    declare type: ActionType.PayInterest
    declare playerId: string
    declare metadata?: PayInterestMetadata

    constructor(data: PayInterest) {
        super(data, PayInterestValidator)
    }

    apply(state: HydratedIberianRailwaysGameState, _context?: MachineContext) {
        const player = state.getPlayerState(this.playerId)
        const payment = interestPayment(player.cash, player.loans)
        player.loans += payment.loansTaken
        player.cash += payment.loansTaken * RULE_TABLES.loanAmount - payment.paid
        this.metadata = { round: state.currentRoundNumber(), ...payment }
    }
}
