import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { claimCount, totalClaims, withClaims } from '../data/claims.js'
import { DistrictId } from '../data/coloradoMap.js'
import { ActionType } from '../definition/actions.js'
import {
    EndTrigger,
    type HydratedColoradoMidlandGameState,
    type MineOnTrack
} from '../model/gameState.js'
import { withEndTriggers } from '../rules/endOfGame.js'
import { mineTrackAfterShutDown } from '../rules/mines.js'
import { ActionRound, roundNumber } from '../rules/round.js'
import { turnPlayerId } from '../rules/turnOrder.js'

export type ShutDownMineRefusal =
    'not-your-turn' | 'not-own-mine' | 'replacement-not-in-holdings' | 'replacement-required'

export type ShutDownMineVerdict =
    { legal: true; mine: MineOnTrack } | { legal: false; reason: ShutDownMineRefusal }

export type ShutDownMineMetadata = Type.Static<typeof ShutDownMineMetadata>
export const ShutDownMineMetadata = Type.Object({
    round: ActionRound,
    // The district of the mine shut down.
    districtId: DistrictId,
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
            // The Mine Track position of the mine to shut down, counted from the top, 0 for
            // position 1. A position, not a district: where the mine sits decides the slide
            // (rules-interpretations: A mine named by its position).
            position: Type.Integer({ minimum: 0 }),
            // The district of the replacement claim; absent only when the player's Holdings are
            // empty.
            replacementDistrictId: Type.Optional(DistrictId)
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
    declare position: number
    declare replacementDistrictId?: DistrictId

    constructor(data: ShutDownMine) {
        super(data, ShutDownMineValidator)
    }

    // Shut Down a Mine: one of the player's own mines, replaced from their own Holdings while they
    // hold a claim (rules-interpretations: Shut down).
    verdict(state: HydratedColoradoMidlandGameState): ShutDownMineVerdict {
        if (this.playerId !== turnPlayerId(state)) {
            return { legal: false, reason: 'not-your-turn' }
        }
        const mine = state.mineTrack[this.position]
        if (mine === undefined || mine === null || mine.playerId !== this.playerId) {
            return { legal: false, reason: 'not-own-mine' }
        }
        const holdings = state.getPlayerState(this.playerId).holdings
        if (this.replacementDistrictId === undefined) {
            return totalClaims(holdings) > 0
                ? { legal: false, reason: 'replacement-required' }
                : { legal: true, mine }
        }
        return claimCount(holdings, this.replacementDistrictId) > 0
            ? { legal: true, mine }
            : { legal: false, reason: 'replacement-not-in-holdings' }
    }

    // Shut Down a Mine: the mine is discarded and scores nothing; with empty Holdings its position
    // stays empty and the game ends at the end of the round.
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`Position ${this.position + 1} cannot be shut down: ${verdict.reason}`)
        }
        const replacement = this.takeReplacement(state)
        state.mineTrack = mineTrackAfterShutDown(state.mineTrack, this.position, replacement)
        state.discards = withClaims(state.discards, verdict.mine.districtId, 1)
        const triggersMet: EndTrigger[] = replacement === undefined ? ['empty-holdings'] : []
        state.endTriggers = withEndTriggers(state.endTriggers, triggersMet)
        this.metadata = {
            round: roundNumber(state),
            districtId: verdict.mine.districtId,
            ...(replacement === undefined
                ? {}
                : // The replacement is the last mine on the track.
                  { replacementPosition: state.mineTrack.findLastIndex((mine) => mine !== null) }),
            triggersMet
        }
    }

    // Shut Down a Mine: the replacement claim leaves the player's Holdings for the track.
    private takeReplacement(state: HydratedColoradoMidlandGameState): MineOnTrack | undefined {
        const districtId = this.replacementDistrictId
        if (districtId === undefined) {
            return undefined
        }
        const player = state.getPlayerState(this.playerId)
        player.holdings = withClaims(player.holdings, districtId, -1)
        return { districtId, playerId: this.playerId, scored: false }
    }
}
