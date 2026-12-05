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
import { mineTrackAfterShutDown, newMine } from '../rules/mines.js'
import { ActionRound, roundNumber } from '../rules/round.js'
import { turnPlayerId } from '../rules/turnOrder.js'

export type ShutDownMineRefusal =
    | 'not-your-turn'
    | 'mine-not-on-track'
    | 'not-own-mine'
    | 'replacement-not-in-holdings'
    | 'replacement-required'

export type ShutDownMineVerdict =
    { legal: true; mine: MineOnTrack } | { legal: false; reason: ShutDownMineRefusal }

export type ShutDownMineMetadata = Type.Static<typeof ShutDownMineMetadata>
export const ShutDownMineMetadata = Type.Object({
    round: ActionRound,
    // Where the mine shut down sat, counted from the top, 0 for position 1.
    position: Type.Integer({ minimum: 0 }),
    // The district of the mine shut down, and which of its cards it was.
    districtId: DistrictId,
    claimNumber: Type.Integer({ minimum: 1 }),
    replacementPosition: Type.Optional(Type.Integer({ minimum: 0 })),
    replacementClaimNumber: Type.Optional(Type.Integer({ minimum: 1 })),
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
            // The mine to shut down, by the id it was given when placed: two mines of one owner and
            // district are otherwise alike (rules-interpretations: A mine named by its id).
            mineId: Type.String({ minLength: 1 }),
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
    declare mineId: string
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
        const mine = state.mineTrack.find(
            (position): position is MineOnTrack => position?.mineId === this.mineId
        )
        if (mine === undefined) {
            return { legal: false, reason: 'mine-not-on-track' }
        }
        if (mine.playerId !== this.playerId) {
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
    // stays empty and the game ends at the end of the round, which the end check reads from the
    // Holdings themselves (rules-interpretations: Empty Holdings).
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`Mine ${this.mineId} cannot be shut down: ${verdict.reason}`)
        }
        const position = state.mineTrack.findIndex((mine) => mine?.mineId === this.mineId)
        const replacement = this.takeReplacement(state)
        state.mineTrack = mineTrackAfterShutDown(state.mineTrack, this.mineId, replacement)
        state.discards = withClaims(state.discards, verdict.mine.districtId, 1)
        const triggersMet: EndTrigger[] = replacement === undefined ? ['empty-holdings'] : []
        this.metadata = {
            round: roundNumber(state),
            position,
            districtId: verdict.mine.districtId,
            claimNumber: verdict.mine.claimNumber,
            ...(replacement === undefined
                ? {}
                : {
                      // The replacement is the last mine on the track.
                      replacementPosition: state.mineTrack.findLastIndex((mine) => mine !== null),
                      replacementClaimNumber: replacement.claimNumber
                  }),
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
        return newMine(state, districtId, this.playerId)
    }
}
