import { GameAction, HydratableAction, MachineContext, assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RailroadId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { treasuryOf } from '../rules/build.js'
import { homeOptions } from '../rules/charter.js'
import { ActionTurn, turnNumber } from '../rules/turns.js'

export type CancelCharterRefusal = 'no-charter' | 'not-the-president' | 'can-build'

export type CancelCharterVerdict = { legal: true } | { legal: false; reason: CancelCharterRefusal }

export type CancelCharterMetadata = Type.Static<typeof CancelCharterMetadata>
export const CancelCharterMetadata = Type.Object({
    turn: ActionTurn,
    railroadId: RailroadId,
    // The winning bid, back to the President.
    refund: Type.Integer({ minimum: 0 })
})

export type CancelCharter = Type.Static<typeof CancelCharter>
export const CancelCharter = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.CancelCharter),
            playerId: Type.String(),
            metadata: Type.Optional(CancelCharterMetadata)
        })
    ])
)

export const CancelCharterValidator = Compile(CancelCharter)

export function isCancelCharter(action?: GameAction): action is CancelCharter {
    return action?.type === ActionType.CancelCharter
}

// The game's own action when a newly chartered railroad cannot reach a second city.
export class HydratedCancelCharter
    extends HydratableAction<typeof CancelCharter>
    implements CancelCharter
{
    declare type: ActionType.CancelCharter
    declare playerId: string
    declare metadata?: CancelCharterMetadata

    constructor(data: CancelCharter) {
        super(data, CancelCharterValidator)
    }

    verdict(state: HydratedGulfMobileOhioGameState): CancelCharterVerdict {
        const building = state.building
        if (
            building?.kind !== 'charter' ||
            building.cubesPlaced > 0 ||
            state.railroads[building.railroadId]?.status !== 'chartered'
        ) {
            return { legal: false, reason: 'no-charter' }
        }
        if (building.playerId !== this.playerId) {
            return { legal: false, reason: 'not-the-president' }
        }
        if (homeOptions(state.board, state, building.railroadId, treasuryOf(building)).length > 0) {
            return { legal: false, reason: 'can-build' }
        }
        return { legal: true }
    }

    // Charter a Railroad: with no home city from which a second city can be reached, the sale is
    // cancelled. The bid goes back to the winner; the Charter share, with its colour cube back in
    // the supply, goes back to the board, the railroad available again (rules-interpretations:
    // Cancelling a charter).
    apply(state: HydratedGulfMobileOhioGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`The charter cannot be cancelled: ${verdict.reason}`)
        }
        const building = state.building
        assertExists(building, 'No charter is in progress')
        const { railroadId } = building
        const shares = state.shares[railroadId]
        assertExists(shares, `${railroadId} has no shares`)
        const refund = treasuryOf(building)
        state.getPlayerState(this.playerId).cash += refund
        state.shares[railroadId] = { charterFlipped: shares.charterFlipped }
        state.railroads[railroadId] = { status: 'available' }
        state.building = undefined
        this.metadata = { turn: turnNumber(state), railroadId, refund }
    }
}
