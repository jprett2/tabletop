import { GameAction, HydratableAction, MachineContext, assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { isBuildingTurnOf } from '../rules/buildingTurn.js'
import { ActionRound, roundNumber } from '../rules/round.js'
import { takeoverOffer, unusedColourGroups } from '../rules/supply.js'

export type TakeOverGroupRefusal = 'not-building-turn' | 'no-takeover-offered' | 'group-not-unused'

export type TakeOverGroupVerdict =
    { legal: true; railroadId: RailroadId } | { legal: false; reason: TakeOverGroupRefusal }

export type TakeOverGroupMetadata = Type.Static<typeof TakeOverGroupMetadata>
export const TakeOverGroupMetadata = Type.Object({
    round: ActionRound,
    // The railroad that took the group over.
    railroadId: RailroadId
})

export type TakeOverGroup = Type.Static<typeof TakeOverGroup>
export const TakeOverGroup = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.TakeOverGroup),
            playerId: Type.String(),
            metadata: Type.Optional(TakeOverGroupMetadata),
            groupId: RailroadId
        })
    ])
)

export const TakeOverGroupValidator = Compile(TakeOverGroup)

export function isTakeOverGroup(action?: GameAction): action is TakeOverGroup {
    return action?.type === ActionType.TakeOverGroup
}

export class HydratedTakeOverGroup
    extends HydratableAction<typeof TakeOverGroup>
    implements TakeOverGroup
{
    declare type: ActionType.TakeOverGroup
    declare playerId: string
    declare metadata?: TakeOverGroupMetadata
    declare groupId: RailroadId

    constructor(data: TakeOverGroup) {
        super(data, TakeOverGroupValidator)
    }

    // Large railroads: the player who placed the last cube picks any unused colour group
    // (rules-interpretations: Takeover at once and final).
    verdict(state: HydratedColoradoMidlandGameState): TakeOverGroupVerdict {
        if (!isBuildingTurnOf(state, this.playerId)) {
            return { legal: false, reason: 'not-building-turn' }
        }
        const railroadId = takeoverOffer(state)
        if (railroadId === undefined) {
            return { legal: false, reason: 'no-takeover-offered' }
        }
        if (!unusedColourGroups(state.railroads).includes(this.groupId)) {
            return { legal: false, reason: 'group-not-unused' }
        }
        return { legal: true, railroadId }
    }

    // Large railroads: the railroad takes over all of the group's cubes.
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`${this.groupId} cannot be taken over: ${verdict.reason}`)
        }
        const railroad = state.railroads.find((candidate) => candidate.id === verdict.railroadId)
        assertExists(railroad, `${verdict.railroadId} is not started`)
        railroad.groups = [...railroad.groups, this.groupId]
        this.metadata = { round: roundNumber(state), railroadId: verdict.railroadId }
    }
}
