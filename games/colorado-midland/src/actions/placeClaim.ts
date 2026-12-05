import { GameAction, HydratableAction, MachineContext, assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { claimCount, withClaims } from '../data/claims.js'
import { DistrictId } from '../data/coloradoMap.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { emptyPositions, newMine, nextRefill } from '../rules/mines.js'
import { ActionRound, roundNumber } from '../rules/round.js'
import { turnPlayerId } from '../rules/turnOrder.js'

export type PlaceClaimRefusal = 'not-your-turn' | 'district-not-in-holdings' | 'mine-track-full'

export type PlaceClaimVerdict = { legal: true } | { legal: false; reason: PlaceClaimRefusal }

export type PlaceClaimMetadata = Type.Static<typeof PlaceClaimMetadata>
export const PlaceClaimMetadata = Type.Object({
    round: ActionRound,
    // Counted from the top, 0 for position 1.
    position: Type.Integer({ minimum: 0 }),
    // Which of its district's cards the claim placed is.
    claimNumber: Type.Integer({ minimum: 1 })
})

export type PlaceClaim = Type.Static<typeof PlaceClaim>
export const PlaceClaim = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.PlaceClaim),
            playerId: Type.String(),
            metadata: Type.Optional(PlaceClaimMetadata),
            // A claim of this district, from the player's Holdings.
            districtId: DistrictId
        })
    ])
)

export const PlaceClaimValidator = Compile(PlaceClaim)

export function isPlaceClaim(action?: GameAction): action is PlaceClaim {
    return action?.type === ActionType.PlaceClaim
}

// In setup, the top empty position; at the end of a round, the position of the Replacement Order box
// being refilled (rules-interpretations: Refilling).
function placementPosition(state: HydratedColoradoMidlandGameState): number | undefined {
    return nextRefill(state)?.position ?? emptyPositions(state.mineTrack)[0]
}

export class HydratedPlaceClaim extends HydratableAction<typeof PlaceClaim> implements PlaceClaim {
    declare type: ActionType.PlaceClaim
    declare playerId: string
    declare metadata?: PlaceClaimMetadata
    declare districtId: DistrictId

    constructor(data: PlaceClaim) {
        super(data, PlaceClaimValidator)
    }

    // Setup and refills: on their turn, a player moves a claim of their choice from their own
    // Holdings (rules-interpretations: Filling the Mine Track; Refilling).
    verdict(state: HydratedColoradoMidlandGameState): PlaceClaimVerdict {
        if (this.playerId !== turnPlayerId(state)) {
            return { legal: false, reason: 'not-your-turn' }
        }
        if (claimCount(state.getPlayerState(this.playerId).holdings, this.districtId) === 0) {
            return { legal: false, reason: 'district-not-in-holdings' }
        }
        if (placementPosition(state) === undefined) {
            return { legal: false, reason: 'mine-track-full' }
        }
        return { legal: true }
    }

    // The claim goes to the next Mine Track position, marked with its owner's cube.
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`A ${this.districtId} claim cannot be placed: ${verdict.reason}`)
        }
        const position = placementPosition(state)
        assertExists(position, 'The Mine Track has no position to fill')
        const player = state.getPlayerState(this.playerId)
        player.holdings = withClaims(player.holdings, this.districtId, -1)
        const mine = newMine(state, this.districtId, this.playerId)
        state.mineTrack[position] = mine
        this.metadata = { round: roundNumber(state), position, claimNumber: mine.claimNumber }
    }
}
