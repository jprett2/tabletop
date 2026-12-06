import { GameAction, HydratableAction, assert, type MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RULE_TABLES } from '../data/ruleTables.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'
import { canPayOff } from '../rules/money.js'
import { RoundMetadata } from './round.js'

export type PayOffLoan = Type.Static<typeof PayOffLoan>
export const PayOffLoan = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.PayOffLoan),
            playerId: Type.String(),
            metadata: Type.Optional(RoundMetadata)
        })
    ])
)

export const PayOffLoanValidator = Compile(PayOffLoan)

export function isPayOffLoan(action?: GameAction): action is PayOffLoan {
    return action?.type === ActionType.PayOffLoan
}

// One loan a turn, paid from cash (rules-interpretations.md, Paying off).
export class HydratedPayOffLoan extends HydratableAction<typeof PayOffLoan> implements PayOffLoan {
    declare type: ActionType.PayOffLoan
    declare playerId: string
    declare metadata?: RoundMetadata

    constructor(data: PayOffLoan) {
        super(data, PayOffLoanValidator)
    }

    apply(state: HydratedIberianRailwaysGameState, _context?: MachineContext) {
        const player = state.getPlayerState(this.playerId)
        assert(canPayOff(player), `${this.playerId} cannot pay off a loan`)
        player.cash -= RULE_TABLES.payOffPrice
        player.loans -= 1
        player.paidOffThisTurn = true
        this.metadata = { round: state.currentRoundNumber() }
    }
}
