import { GameAction, HydratableAction, type MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ActionType } from '../definition/actions.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'
import { RoundMetadata } from './round.js'

export type KeepLoans = Type.Static<typeof KeepLoans>
export const KeepLoans = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.KeepLoans),
            playerId: Type.String(),
            metadata: Type.Optional(RoundMetadata)
        })
    ])
)

export const KeepLoansValidator = Compile(KeepLoans)

export function isKeepLoans(action?: GameAction): action is KeepLoans {
    return action?.type === ActionType.KeepLoans
}

// Paying off a loan is optional (rules-interpretations.md, Paying off).
export class HydratedKeepLoans extends HydratableAction<typeof KeepLoans> implements KeepLoans {
    declare type: ActionType.KeepLoans
    declare playerId: string
    declare metadata?: RoundMetadata

    constructor(data: KeepLoans) {
        super(data, KeepLoansValidator)
    }

    apply(state: HydratedIberianRailwaysGameState, _context?: MachineContext) {
        this.metadata = { round: state.currentRoundNumber() }
    }
}
