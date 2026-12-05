import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { bullMarketCardTaker, poorestPlayerIds } from '../model/bullMarketRules.js'
import type { HydratedSpGameState } from '../model/gameState.js'

export type AwardBullMarketCardMetadata = Type.Static<typeof AwardBullMarketCardMetadata>
export const AwardBullMarketCardMetadata = Type.Object({
    holderId: Type.String(),
    // The holder's cash as they take the card.
    holderCash: Type.Number(),
    formerHolderId: Type.Optional(Type.String()),
    poorestPlayerIds: Type.Array(Type.String()),
    round: Type.Number()
})

export type AwardBullMarketCard = Type.Static<typeof AwardBullMarketCard>
export const AwardBullMarketCard = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.AwardBullMarketCard),
            metadata: Type.Optional(AwardBullMarketCardMetadata)
        })
    ])
)

export const AwardBullMarketCardValidator = Compile(AwardBullMarketCard)

export function isAwardBullMarketCard(action?: GameAction): action is AwardBullMarketCard {
    return action?.type === ActionType.AwardBullMarketCard
}

// After every railroad has operated, the poorest player takes the Bull Market card and the
// offers begin with them.
export class HydratedAwardBullMarketCard
    extends HydratableAction<typeof AwardBullMarketCard>
    implements AwardBullMarketCard
{
    declare type: ActionType.AwardBullMarketCard
    declare metadata?: AwardBullMarketCardMetadata

    constructor(data: AwardBullMarketCard) {
        super(data, AwardBullMarketCardValidator)
    }

    apply(state: HydratedSpGameState, _context?: MachineContext) {
        const formerHolderId = state.bullMarketHolderId
        const holderId = bullMarketCardTaker(state)
        state.bullMarketHolderId = holderId
        this.metadata = {
            holderId,
            holderCash: state.getPlayerState(holderId).cash,
            ...(formerHolderId === undefined ? {} : { formerHolderId }),
            poorestPlayerIds: poorestPlayerIds(state),
            round: state.roundNumber()
        }
    }
}
