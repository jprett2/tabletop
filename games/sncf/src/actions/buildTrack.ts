import { GameAction, HydratableAction, MachineContext, assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { boardMap } from '../data/boardMaps.js'
import { HexId } from '../data/hexes.js'
import { BUILD_LIMIT } from '../data/limits.js'
import { RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedSncfGameState } from '../model/gameState.js'
import { isBuildingTurnOf } from '../rules/buildingTurn.js'
import { hasLegalPlacement, placementTest, type PlacementRefusal } from '../rules/placement.js'
import { pointsForEntering } from '../rules/points.js'
import { trackWith } from '../rules/track.js'
import { RoundNumber, TurnNumber, turnStamp } from '../rules/turn.js'

export type BuildTrackRefusal = 'not-building-turn' | 'off-map' | 'build-limit' | PlacementRefusal

export type BuildTrackVerdict = { legal: true } | { legal: false; reason: BuildTrackRefusal }

// What history shows of a track: the turn and round, the railroad that built it and the points it
// gained, which a city's colour gives (the hex is the action's own).
export type BuildTrackMetadata = Type.Static<typeof BuildTrackMetadata>
export const BuildTrackMetadata = Type.Object({
    turn: TurnNumber,
    round: RoundNumber,
    railroadId: RailroadId,
    pointsGained: Type.Integer({ minimum: 0 })
})

export type BuildTrack = Type.Static<typeof BuildTrack>
export const BuildTrack = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.BuildTrack),
            playerId: Type.String(),
            metadata: Type.Optional(BuildTrackMetadata),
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
    declare hexId: HexId

    constructor(data: BuildTrack) {
        super(data, BuildTrackValidator)
    }

    // Build Railroad Track: one cube of the building railroad, in the seat's own building turn, up to
    // five, where the placement test allows (rules-interpretations: One track an action).
    verdict(state: HydratedSncfGameState): BuildTrackVerdict {
        if (!isBuildingTurnOf(state, this.playerId) || state.building === undefined) {
            return { legal: false, reason: 'not-building-turn' }
        }
        const board = boardMap(state.mapId)
        if (!board.hasHex(this.hexId)) {
            return { legal: false, reason: 'off-map' }
        }
        if (state.building.placed >= BUILD_LIMIT) {
            return { legal: false, reason: 'build-limit' }
        }
        return placementTest(board, state, state.building.railroadId, this.hexId)
    }

    // Build Railroad Track: the cube leaves the box for the hex, and a city it enters adds its points
    // at once (rules-interpretations: City points).
    apply(state: HydratedSncfGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`No track can be built in ${this.hexId}: ${verdict.reason}`)
        }
        assertExists(state.building, 'A track is built only in a building turn')
        const { railroadId, placed } = state.building
        const pointsGained = pointsForEntering(boardMap(state.mapId), this.hexId)
        state.track = trackWith(state.track, { hexId: this.hexId, railroadId })
        state.boxes[railroadId] -= 1
        state.points[railroadId] += pointsGained
        state.building = { railroadId, placed: placed + 1 }
        this.metadata = { ...turnStamp(state), railroadId, pointsGained }
    }

    // Build Railroad Track: the building railroad has placed fewer than five and has a hex to enter.
    static canBuild(state: HydratedSncfGameState, playerId: string): boolean {
        return (
            isBuildingTurnOf(state, playerId) &&
            state.building !== undefined &&
            state.building.placed < BUILD_LIMIT &&
            hasLegalPlacement(boardMap(state.mapId), state, state.building.railroadId)
        )
    }
}
