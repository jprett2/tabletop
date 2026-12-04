import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ClaimId } from '../data/claims.js'
import { ActionType } from '../definition/actions.js'
import {
    EndTrigger,
    type HydratedColoradoMidlandGameState,
    type MineOnTrack
} from '../model/gameState.js'
import { withEndTriggers } from '../rules/endOfGame.js'
import { mineTrackAfterShutDown } from '../rules/mines.js'
import { turnPlayerId } from '../rules/turnOrder.js'

export type ShutDownMineRefusal =
    'not-your-turn' | 'not-own-mine' | 'replacement-not-in-holdings' | 'replacement-required'

export type ShutDownMineVerdict =
    { legal: true; position: number } | { legal: false; reason: ShutDownMineRefusal }

export type ShutDownMineMetadata = Type.Static<typeof ShutDownMineMetadata>
export const ShutDownMineMetadata = Type.Object({
    // Counted from the top, 0 for position 1.
    position: Type.Integer({ minimum: 0 }),
    replacementPosition: Type.Optional(Type.Integer({ minimum: 0 })),
    triggersMet: Type.Array(EndTrigger)
})

export type ShutDownMine = Type.Static<typeof ShutDownMine>
export const ShutDownMine = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.ShutDownMine),
            playerId: Type.String(),
            metadata: Type.Optional(ShutDownMineMetadata),
            // The mine on the Mine Track to shut down.
            claimId: ClaimId,
            // Absent only when the player's Holdings are empty.
            replacementClaimId: Type.Optional(ClaimId)
        })
    ])
)

export const ShutDownMineValidator = Compile(ShutDownMine)

export function isShutDownMine(action?: GameAction): action is ShutDownMine {
    return action?.type === ActionType.ShutDownMine
}

// Shut Down a Mine needs a mine of the player's own on the track.
export function hasOwnMine(state: HydratedColoradoMidlandGameState, playerId: string): boolean {
    return state.mineTrack.some((position) => position?.playerId === playerId)
}

export class HydratedShutDownMine
    extends HydratableAction<typeof ShutDownMine>
    implements ShutDownMine
{
    declare type: ActionType.ShutDownMine
    declare playerId: string
    declare metadata?: ShutDownMineMetadata
    declare claimId: ClaimId
    declare replacementClaimId?: ClaimId

    constructor(data: ShutDownMine) {
        super(data, ShutDownMineValidator)
    }

    // Shut Down a Mine: one of the player's own mines, replaced from their own Holdings while they
    // hold a claim (rules-interpretations: Shut down).
    verdict(state: HydratedColoradoMidlandGameState): ShutDownMineVerdict {
        if (this.playerId !== turnPlayerId(state)) {
            return { legal: false, reason: 'not-your-turn' }
        }
        const position = state.mineTrack.findIndex(
            (mine) => mine?.claimId === this.claimId && mine.playerId === this.playerId
        )
        if (position === -1) {
            return { legal: false, reason: 'not-own-mine' }
        }
        const holdings = state.getPlayerState(this.playerId).holdings
        if (this.replacementClaimId === undefined) {
            return holdings.length > 0
                ? { legal: false, reason: 'replacement-required' }
                : { legal: true, position }
        }
        return holdings.includes(this.replacementClaimId)
            ? { legal: true, position }
            : { legal: false, reason: 'replacement-not-in-holdings' }
    }

    // Shut Down a Mine: the mine is discarded and scores nothing; with empty Holdings its position
    // stays empty and the game ends at the end of the round.
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`${this.claimId} cannot be shut down: ${verdict.reason}`)
        }
        const replacement = this.takeReplacement(state)
        state.mineTrack = mineTrackAfterShutDown(state.mineTrack, verdict.position, replacement)
        state.discards = [...state.discards, this.claimId]
        const triggersMet: EndTrigger[] = replacement === undefined ? ['empty-holdings'] : []
        state.endTriggers = withEndTriggers(state.endTriggers, triggersMet)
        this.metadata = {
            position: verdict.position,
            ...(replacement === undefined
                ? {}
                : {
                      replacementPosition: state.mineTrack.findIndex(
                          (position) => position?.claimId === replacement.claimId
                      )
                  }),
            triggersMet
        }
    }

    private takeReplacement(state: HydratedColoradoMidlandGameState): MineOnTrack | undefined {
        const claimId = this.replacementClaimId
        if (claimId === undefined) {
            return undefined
        }
        const player = state.getPlayerState(this.playerId)
        player.holdings = player.holdings.filter((held) => held !== claimId)
        return { claimId, playerId: this.playerId, scored: false }
    }
}
