import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { isBuildingTurnOf } from '../rules/buildingTurn.js'
import { ActionRound, roundNumber } from '../rules/round.js'
import { takeoverOffer } from '../rules/supply.js'

export type DeclineTakeoverRefusal = 'not-building-turn' | 'no-takeover-offered'

export type DeclineTakeoverVerdict =
    { legal: true; railroadId: RailroadId } | { legal: false; reason: DeclineTakeoverRefusal }

export type DeclineTakeoverMetadata = Type.Static<typeof DeclineTakeoverMetadata>
export const DeclineTakeoverMetadata = Type.Object({
    round: ActionRound,
    // The railroad that will take over no group.
    railroadId: RailroadId
})

export type DeclineTakeover = Type.Static<typeof DeclineTakeover>
export const DeclineTakeover = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.DeclineTakeover),
            playerId: Type.String(),
            metadata: Type.Optional(DeclineTakeoverMetadata)
        })
    ])
)

export const DeclineTakeoverValidator = Compile(DeclineTakeover)

export function isDeclineTakeover(action?: GameAction): action is DeclineTakeover {
    return action?.type === ActionType.DeclineTakeover
}

export class HydratedDeclineTakeover
    extends HydratableAction<typeof DeclineTakeover>
    implements DeclineTakeover
{
    declare type: ActionType.DeclineTakeover
    declare playerId: string
    declare metadata?: DeclineTakeoverMetadata

    constructor(data: DeclineTakeover) {
        super(data, DeclineTakeoverValidator)
    }

    // Large railroads: the player who placed the last cube may decline the offer.
    verdict(state: HydratedColoradoMidlandGameState): DeclineTakeoverVerdict {
        if (!isBuildingTurnOf(state, this.playerId)) {
            return { legal: false, reason: 'not-building-turn' }
        }
        const railroadId = takeoverOffer(state)
        return railroadId === undefined
            ? { legal: false, reason: 'no-takeover-offered' }
            : { legal: true, railroadId }
    }

    // Declining is final: the railroad builds no more (rules-interpretations: Takeover at once and
    // final).
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`No takeover can be declined: ${verdict.reason}`)
        }
        state.declinedTakeover = [...state.declinedTakeover, verdict.railroadId]
        this.metadata = { round: roundNumber(state), railroadId: verdict.railroadId }
    }
}
