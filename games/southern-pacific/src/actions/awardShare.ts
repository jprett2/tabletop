import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { ShareSale, awardShare } from '../model/shareAuctionRules.js'

export type AwardShareMetadata = Type.Static<typeof AwardShareMetadata>
export const AwardShareMetadata = Type.Object({
    sale: ShareSale,
    round: Type.Number()
})

export type AwardShare = Type.Static<typeof AwardShare>
export const AwardShare = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.AwardShare),
            metadata: Type.Optional(AwardShareMetadata)
        })
    ])
)

export const AwardShareValidator = Compile(AwardShare)

export function isAwardShare(action?: GameAction): action is AwardShare {
    return action?.type === ActionType.AwardShare
}

export class HydratedAwardShare extends HydratableAction<typeof AwardShare> implements AwardShare {
    declare type: ActionType.AwardShare
    declare metadata?: AwardShareMetadata

    constructor(data: AwardShare) {
        super(data, AwardShareValidator)
    }

    apply(state: HydratedSpGameState, _context?: MachineContext) {
        const sale = awardShare(state)
        this.metadata = { sale, round: state.roundNumber() }
    }
}
