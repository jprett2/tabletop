import { GameAction, HydratableAction, type MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ActionType } from '../definition/actions.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'
import { RoundMetadata } from './round.js'

export type BuyNothing = Type.Static<typeof BuyNothing>
export const BuyNothing = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.BuyNothing),
            playerId: Type.String(),
            metadata: Type.Optional(RoundMetadata)
        })
    ])
)

export const BuyNothingValidator = Compile(BuyNothing)

export function isBuyNothing(action?: GameAction): action is BuyNothing {
    return action?.type === ActionType.BuyNothing
}

// After choosing Purchase a player may buy nothing (rules-interpretations.md, Choosing an
// action).
export class HydratedBuyNothing extends HydratableAction<typeof BuyNothing> implements BuyNothing {
    declare type: ActionType.BuyNothing
    declare playerId: string
    declare metadata?: RoundMetadata

    constructor(data: BuyNothing) {
        super(data, BuyNothingValidator)
    }

    apply(state: HydratedIberianRailwaysGameState, _context?: MachineContext) {
        this.metadata = { round: state.currentRoundNumber() }
    }
}
