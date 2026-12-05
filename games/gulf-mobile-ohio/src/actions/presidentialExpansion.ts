import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RailroadId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { presidentialRailroadIds } from '../rules/actionsOffered.js'
import { ActionTurn, turnNumber, turnPlayerId } from '../rules/turns.js'

export type PresidentialExpansionRefusal =
    'not-your-turn' | 'first-charter-forced' | 'cannot-expand'

export type PresidentialExpansionVerdict =
    { legal: true } | { legal: false; reason: PresidentialExpansionRefusal }

export type PresidentialExpansionMetadata = Type.Static<typeof PresidentialExpansionMetadata>
export const PresidentialExpansionMetadata = Type.Object({
    turn: ActionTurn
})

export type PresidentialExpansion = Type.Static<typeof PresidentialExpansion>
export const PresidentialExpansion = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.PresidentialExpansion),
            playerId: Type.String(),
            metadata: Type.Optional(PresidentialExpansionMetadata),
            railroadId: RailroadId
        })
    ])
)

export const PresidentialExpansionValidator = Compile(PresidentialExpansion)

export function isPresidentialExpansion(action?: GameAction): action is PresidentialExpansion {
    return action?.type === ActionType.PresidentialExpansion
}

export class HydratedPresidentialExpansion
    extends HydratableAction<typeof PresidentialExpansion>
    implements PresidentialExpansion
{
    declare type: ActionType.PresidentialExpansion
    declare playerId: string
    declare metadata?: PresidentialExpansionMetadata
    declare railroadId: RailroadId

    constructor(data: PresidentialExpansion) {
        super(data, PresidentialExpansionValidator)
    }

    // Presidential Expansion: the turn player builds for a railroad whose Charter they hold, one
    // that can place a cube they can pay for (rules-interpretations: Presidential Expansion).
    verdict(state: HydratedGulfMobileOhioGameState): PresidentialExpansionVerdict {
        if (turnPlayerId(state) !== this.playerId) {
            return { legal: false, reason: 'not-your-turn' }
        }
        if (state.firstCharterForced) {
            return { legal: false, reason: 'first-charter-forced' }
        }
        if (!presidentialRailroadIds(state, this.playerId).includes(this.railroadId)) {
            return { legal: false, reason: 'cannot-expand' }
        }
        return { legal: true }
    }

    apply(state: HydratedGulfMobileOhioGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`${this.playerId} cannot expand ${this.railroadId}: ${verdict.reason}`)
        }
        state.building = {
            kind: 'presidential',
            playerId: this.playerId,
            railroadId: this.railroadId,
            cubesPlaced: 0
        }
        this.metadata = { turn: turnNumber(state) }
    }
}
