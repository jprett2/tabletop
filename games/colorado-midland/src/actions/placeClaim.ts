import { GameAction, HydratableAction, MachineContext, assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ClaimId } from '../data/claims.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { emptyPositions } from '../rules/mines.js'
import { turnPlayerId } from '../stateHandlers/flow.js'

export type PlaceClaimRefusal = 'not-your-turn' | 'claim-not-in-holdings' | 'mine-track-full'

export type PlaceClaimVerdict = { legal: true } | { legal: false; reason: PlaceClaimRefusal }

export type PlaceClaimMetadata = Type.Static<typeof PlaceClaimMetadata>
export const PlaceClaimMetadata = Type.Object({
    // Counted from the top, 0 for position 1.
    position: Type.Integer({ minimum: 0 })
})

export type PlaceClaim = Type.Static<typeof PlaceClaim>
export const PlaceClaim = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.PlaceClaim),
            playerId: Type.String(),
            metadata: Type.Optional(PlaceClaimMetadata),
            claimId: ClaimId
        })
    ])
)

export const PlaceClaimValidator = Compile(PlaceClaim)

export function isPlaceClaim(action?: GameAction): action is PlaceClaim {
    return action?.type === ActionType.PlaceClaim
}

export class HydratedPlaceClaim extends HydratableAction<typeof PlaceClaim> implements PlaceClaim {
    declare type: ActionType.PlaceClaim
    declare playerId: string
    declare metadata?: PlaceClaimMetadata
    declare claimId: ClaimId

    constructor(data: PlaceClaim) {
        super(data, PlaceClaimValidator)
    }

    // Setup: on their turn, a player moves a claim of their choice from their own Holdings.
    verdict(state: HydratedColoradoMidlandGameState): PlaceClaimVerdict {
        if (this.playerId !== turnPlayerId(state)) {
            return { legal: false, reason: 'not-your-turn' }
        }
        if (!state.getPlayerState(this.playerId).holdings.includes(this.claimId)) {
            return { legal: false, reason: 'claim-not-in-holdings' }
        }
        if (emptyPositions(state.mineTrack).length === 0) {
            return { legal: false, reason: 'mine-track-full' }
        }
        return { legal: true }
    }

    // Setup: the claim goes to the next Mine Track position, marked with its owner's cube.
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`${this.claimId} cannot be placed: ${verdict.reason}`)
        }
        const position = emptyPositions(state.mineTrack)[0]
        assertExists(position, 'The Mine Track has no empty position')
        const player = state.getPlayerState(this.playerId)
        player.holdings = player.holdings.filter((claimId) => claimId !== this.claimId)
        state.mineTrack[position] = {
            claimId: this.claimId,
            playerId: this.playerId,
            scored: false
        }
        this.metadata = { position }
    }
}
