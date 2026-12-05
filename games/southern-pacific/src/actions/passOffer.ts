import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { bullMarketOffererId } from '../model/bullMarketRules.js'
import type { HydratedSpGameState } from '../model/gameState.js'

export type PassOfferMetadata = Type.Static<typeof PassOfferMetadata>
export const PassOfferMetadata = Type.Object({
    round: Type.Number()
})

export type PassOffer = Type.Static<typeof PassOffer>
export const PassOffer = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.PassOffer),
            playerId: Type.String(),
            metadata: Type.Optional(PassOfferMetadata)
        })
    ])
)

export const PassOfferValidator = Compile(PassOffer)

export function isPassOffer(action?: GameAction): action is PassOffer {
    return action?.type === ActionType.PassOffer
}

// A player offers nothing in this Bull Market.
export class HydratedPassOffer extends HydratableAction<typeof PassOffer> implements PassOffer {
    declare type: ActionType.PassOffer
    declare playerId: string
    declare metadata?: PassOfferMetadata

    constructor(data: PassOffer) {
        super(data, PassOfferValidator)
    }

    apply(state: HydratedSpGameState, _context?: MachineContext) {
        assert(state.machineState === MachineState.BullMarketOffer, 'No Bull Market offer is due')
        assert(bullMarketOffererId(state) === this.playerId, 'It is another player’s offer')
        state.currentBullMarket().actedPlayerIds.push(this.playerId)
        this.metadata = { round: state.roundNumber() }
    }

    static canPass(state: HydratedSpGameState, playerId: string): boolean {
        return bullMarketOffererId(state) === playerId
    }
}
