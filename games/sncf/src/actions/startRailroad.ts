import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { CityId } from '../data/boardMap.js'
import { boardMap } from '../data/boardMaps.js'
import { RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedSncfGameState } from '../model/gameState.js'
import { pointsForEntering } from '../rules/points.js'
import { canStartARailroad, mayStart } from '../rules/startRailroad.js'
import { trackWith } from '../rules/track.js'
import { isTurnStepOf, RoundNumber, TurnNumber, turnStamp } from '../rules/turn.js'

// What history shows of a start: the turn and round, and the points the city gave (the railroad and
// the city are the action's own).
export type StartRailroadMetadata = Type.Static<typeof StartRailroadMetadata>
export const StartRailroadMetadata = Type.Object({
    turn: TurnNumber,
    round: RoundNumber,
    pointsGained: Type.Integer({ minimum: 0 })
})

export type StartRailroad = Type.Static<typeof StartRailroad>
export const StartRailroad = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.StartRailroad),
            playerId: Type.String(),
            railroadId: RailroadId,
            cityId: CityId,
            metadata: Type.Optional(StartRailroadMetadata)
        })
    ])
)

export const StartRailroadValidator = Compile(StartRailroad)

export function isStartRailroad(action?: GameAction): action is StartRailroad {
    return action?.type === ActionType.StartRailroad
}

export class HydratedStartRailroad
    extends HydratableAction<typeof StartRailroad>
    implements StartRailroad
{
    declare type: ActionType.StartRailroad
    declare playerId: string
    declare railroadId: RailroadId
    declare cityId: CityId
    declare metadata?: StartRailroadMetadata

    constructor(data: StartRailroad) {
        super(data, StartRailroadValidator)
    }

    // Germany, Start a Railroad: at the turn's start, a railroad with no cube on the map and a cube
    // in its box, in a city at least 4 hexes from every railroad's track (rules-interpretations:
    // Four hexes away, When a railroad may start).
    isLegal(state: HydratedSncfGameState): boolean {
        return (
            isTurnStepOf(state, this.playerId, MachineState.ChoosingAction) &&
            mayStart(boardMap(state.mapId), state, this.railroadId, this.cityId)
        )
    }

    // Germany, Start a Railroad: one cube leaves the railroad's box for the city, which adds its
    // points as any track entering it does (rules-interpretations: A start scores its city).
    apply(state: HydratedSncfGameState, _context?: MachineContext) {
        assert(this.isLegal(state), `${this.railroadId} cannot start in ${this.cityId} now`)
        const board = boardMap(state.mapId)
        const hexId = board.cityHexId(this.cityId)
        const pointsGained = pointsForEntering(board, hexId)
        state.track = trackWith(state.track, { hexId, railroadId: this.railroadId })
        state.boxes[this.railroadId] -= 1
        state.points[this.railroadId] += pointsGained
        this.metadata = { ...turnStamp(state), pointsGained }
    }

    // Germany, Start a Railroad: at the turn's start, some railroad may start somewhere
    // (rules-interpretations: When a railroad may start).
    static canStart(state: HydratedSncfGameState, playerId: string): boolean {
        return (
            isTurnStepOf(state, playerId, MachineState.ChoosingAction) &&
            canStartARailroad(boardMap(state.mapId), state)
        )
    }
}
