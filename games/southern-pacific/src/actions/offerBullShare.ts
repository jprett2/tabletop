import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { RailroadId } from '../maps/types.js'
import { isBullMarketOfferer, openBullMarketAuction } from '../model/bullMarketRules.js'
import type { HydratedSpGameState } from '../model/gameState.js'

export type OfferBullShareMetadata = Type.Static<typeof OfferBullShareMetadata>
export const OfferBullShareMetadata = Type.Object({
    withdrawnPlayerIds: Type.Array(Type.String()),
    round: Type.Number()
})

export type OfferBullShare = Type.Static<typeof OfferBullShare>
export const OfferBullShare = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.OfferBullShare),
            playerId: Type.String(),
            metadata: Type.Optional(OfferBullShareMetadata),
            railroadId: Type.Enum(RailroadId)
        })
    ])
)

export const OfferBullShareValidator = Compile(OfferBullShare)

export function isOfferBullShare(action?: GameAction): action is OfferBullShare {
    return action?.type === ActionType.OfferBullShare
}

// A player offers one unsold share of any railroad in the Bull Market; it goes once around.
export class HydratedOfferBullShare
    extends HydratableAction<typeof OfferBullShare>
    implements OfferBullShare
{
    declare type: ActionType.OfferBullShare
    declare playerId: string
    declare metadata?: OfferBullShareMetadata
    declare railroadId: RailroadId

    constructor(data: OfferBullShare) {
        super(data, OfferBullShareValidator)
    }

    apply(state: HydratedSpGameState, _context?: MachineContext) {
        assert(isBullMarketOfferer(state, this.playerId), 'It is not this player’s offer')
        assert(state.unsoldShares(this.railroadId) > 0, 'The railroad has no unsold share')
        const withdrawnPlayerIds = openBullMarketAuction(state, this.railroadId, this.playerId)
        this.metadata = { withdrawnPlayerIds, round: state.roundNumber() }
    }

    static canOffer(state: HydratedSpGameState, playerId: string): boolean {
        return isBullMarketOfferer(state, playerId)
    }
}
