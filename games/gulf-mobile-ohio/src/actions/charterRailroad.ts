import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RailroadId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { charterableRailroadIds } from '../rules/actionsOffered.js'
import { openShareAuction } from '../rules/auction.js'
import { ActionTurn, turnNumber, turnPlayerId } from '../rules/turns.js'

export type CharterRailroadRefusal = 'not-your-turn' | 'not-available'

export type CharterRailroadVerdict =
    { legal: true } | { legal: false; reason: CharterRailroadRefusal }

export type CharterRailroadMetadata = Type.Static<typeof CharterRailroadMetadata>
export const CharterRailroadMetadata = Type.Object({
    turn: ActionTurn
})

export type CharterRailroad = Type.Static<typeof CharterRailroad>
export const CharterRailroad = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.CharterRailroad),
            playerId: Type.String(),
            metadata: Type.Optional(CharterRailroadMetadata),
            railroadId: RailroadId
        })
    ])
)

export const CharterRailroadValidator = Compile(CharterRailroad)

export function isCharterRailroad(action?: GameAction): action is CharterRailroad {
    return action?.type === ActionType.CharterRailroad
}

export class HydratedCharterRailroad
    extends HydratableAction<typeof CharterRailroad>
    implements CharterRailroad
{
    declare type: ActionType.CharterRailroad
    declare playerId: string
    declare metadata?: CharterRailroadMetadata
    declare railroadId: RailroadId

    constructor(data: CharterRailroad) {
        super(data, CharterRailroadValidator)
    }

    // Charter a Railroad: the turn player puts an available railroad's Charter share up for auction
    // (rules-interpretations: Actions offered).
    verdict(state: HydratedGulfMobileOhioGameState): CharterRailroadVerdict {
        if (turnPlayerId(state) !== this.playerId) {
            return { legal: false, reason: 'not-your-turn' }
        }
        if (!charterableRailroadIds(state).includes(this.railroadId)) {
            return { legal: false, reason: 'not-available' }
        }
        return { legal: true }
    }

    apply(state: HydratedGulfMobileOhioGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`${this.railroadId} cannot be chartered: ${verdict.reason}`)
        }
        openShareAuction(state, {
            railroadId: this.railroadId,
            share: 'charter',
            openerId: this.playerId
        })
        this.metadata = { turn: turnNumber(state) }
    }
}
