import { GameAction, HydratableAction, MachineContext, assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { coloradoBoard } from '../data/coloradoMap.js'
import { HexId } from '../data/hexes.js'
import { RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { isBuildingTurnOf } from '../rules/buildingTurn.js'
import { bigBonusPayees } from '../rules/mines.js'
import { placementTest, type PlacementRefusal } from '../rules/placement.js'
import { ActionRound, roundNumber } from '../rules/round.js'
import { takeoverOffer } from '../rules/supply.js'
import { trackWith } from '../rules/track.js'

export type BuildTrackRefusal =
    'not-building-turn' | 'takeover-pending' | 'off-map' | PlacementRefusal

export type BuildTrackVerdict =
    { legal: true; cost: number } | { legal: false; reason: BuildTrackRefusal }

export type BuildTrackMetadata = Type.Static<typeof BuildTrackMetadata>
export const BuildTrackMetadata = Type.Object({
    round: ActionRound,
    cost: Type.Integer({ minimum: 1 }),
    pointsLeft: Type.Integer({ minimum: 0 }),
    // The players the Big Bonus paid 1 VP each, in Mine Track order.
    bigBonusPayees: Type.Array(Type.String()),
    // The cube was the railroad's last, and its placer is offered a colour group to take over.
    takeoverOffered: Type.Boolean()
})

export type BuildTrack = Type.Static<typeof BuildTrack>
export const BuildTrack = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.BuildTrack),
            playerId: Type.String(),
            metadata: Type.Optional(BuildTrackMetadata),
            railroadId: RailroadId,
            hexId: HexId
        })
    ])
)

export const BuildTrackValidator = Compile(BuildTrack)

export function isBuildTrack(action?: GameAction): action is BuildTrack {
    return action?.type === ActionType.BuildTrack
}

export class HydratedBuildTrack extends HydratableAction<typeof BuildTrack> implements BuildTrack {
    declare type: ActionType.BuildTrack
    declare playerId: string
    declare metadata?: BuildTrackMetadata
    declare railroadId: RailroadId
    declare hexId: HexId

    constructor(data: BuildTrack) {
        super(data, BuildTrackValidator)
    }

    // Build Railroad Track: the placement test, inside the player's own Build, one cube per action
    // (rules-interpretations: Placement by placement).
    verdict(state: HydratedColoradoMidlandGameState): BuildTrackVerdict {
        if (!isBuildingTurnOf(state, this.playerId)) {
            return { legal: false, reason: 'not-building-turn' }
        }
        if (takeoverOffer(state) !== undefined) {
            return { legal: false, reason: 'takeover-pending' }
        }
        const board = coloradoBoard()
        if (!board.hasHex(this.hexId)) {
            return { legal: false, reason: 'off-map' }
        }
        assertExists(state.building, 'A placement needs a Build')
        return placementTest(board, state, this.railroadId, this.hexId, state.building.pointsLeft)
    }

    // Build Railroad Track: the cube goes on the board and its cost comes off the points left.
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`${this.railroadId} cannot build in ${this.hexId}: ${verdict.reason}`)
        }
        assertExists(state.building, 'A placement needs a Build')
        const pointsLeft = state.building.pointsLeft - verdict.cost
        state.track = trackWith(state.track, { hexId: this.hexId, railroadId: this.railroadId })
        state.building = { pointsLeft }
        const payees = this.payBigBonus(state)
        this.metadata = {
            round: roundNumber(state),
            cost: verdict.cost,
            pointsLeft,
            bigBonusPayees: payees,
            takeoverOffered: takeoverOffer(state) === this.railroadId
        }
    }

    // Big Bonus: a cube in a mine district pays 1 VP to each player with a mine of that district on
    // the Mine Track, once each, the builder included (rules-interpretations: Big Bonus).
    private payBigBonus(state: HydratedColoradoMidlandGameState): string[] {
        const districtId = coloradoBoard().districtIn(this.hexId)
        if (districtId === undefined) {
            return []
        }
        const payees = bigBonusPayees(state.mineTrack, districtId)
        for (const playerId of payees) {
            state.getPlayerState(playerId).vp += 1
        }
        return payees
    }
}
