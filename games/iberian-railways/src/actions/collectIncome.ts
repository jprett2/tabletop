import { GameAction, HydratableAction, type MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ActionType } from '../definition/actions.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'
import { RoundNumber } from './round.js'

export type CollectIncomeMetadata = Type.Static<typeof CollectIncomeMetadata>
export const CollectIncomeMetadata = Type.Object({
    round: RoundNumber,
    amount: Type.Integer({ minimum: 0 })
})

export type CollectIncome = Type.Static<typeof CollectIncome>
export const CollectIncome = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.CollectIncome),
            playerId: Type.String(),
            metadata: Type.Optional(CollectIncomeMetadata)
        })
    ])
)

export const CollectIncomeValidator = Compile(CollectIncome)

export function isCollectIncome(action?: GameAction): action is CollectIncome {
    return action?.type === ActionType.CollectIncome
}

// The turn player receives their income, after their action and before interest
// (rules-interpretations.md, End of a turn).
export class HydratedCollectIncome
    extends HydratableAction<typeof CollectIncome>
    implements CollectIncome
{
    declare type: ActionType.CollectIncome
    declare playerId: string
    declare metadata?: CollectIncomeMetadata

    constructor(data: CollectIncome) {
        super(data, CollectIncomeValidator)
    }

    apply(state: HydratedIberianRailwaysGameState, _context?: MachineContext) {
        const player = state.getPlayerState(this.playerId)
        player.cash += player.income
        this.metadata = { round: state.currentRoundNumber(), amount: player.income }
    }
}
