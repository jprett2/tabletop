import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import {
    GameAction,
    HydratableAction,
    MachineContext,
    assert,
    assertExists
} from '@tabletop/common'
import { RailroadId } from '../components/railroads.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'

export type TrackResult = Type.Static<typeof TrackResult>
export const TrackResult = Type.Object({
    railroadId: Type.Enum(RailroadId),
    built: Type.Array(Type.String())
})

export type EndTrack = Type.Static<typeof EndTrack>
export const EndTrack = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.EndTrack),
            playerId: Type.String(),
            metadata: Type.Optional(TrackResult)
        })
    ])
)

export const EndTrackValidator = Compile(EndTrack)

export function isEndTrack(action?: GameAction): action is EndTrack {
    return action?.type === ActionType.EndTrack
}

export type CompleteTrack = Type.Static<typeof CompleteTrack>
export const CompleteTrack = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.CompleteTrack),
            metadata: Type.Optional(TrackResult)
        })
    ])
)

export const CompleteTrackValidator = Compile(CompleteTrack)

export function isCompleteTrack(action?: GameAction): action is CompleteTrack {
    return action?.type === ActionType.CompleteTrack
}

function finishTrack(state: HydratedTexasPacificGameState): TrackResult {
    const decision = state.trackDecision
    assertExists(decision, 'No Track Decision is under way')
    state.trackDecision = undefined
    return { railroadId: decision.railroadId, built: decision.built }
}

export class HydratedEndTrack extends HydratableAction<typeof EndTrack> implements EndTrack {
    declare type: ActionType.EndTrack
    declare playerId: string
    declare metadata?: TrackResult

    constructor(data: EndTrack) {
        super(data, EndTrackValidator)
    }

    apply(state: HydratedTexasPacificGameState, _context?: MachineContext) {
        assert(state.isBuildingTrack(this.playerId), 'It is not your Track Decision')
        this.metadata = finishTrack(state)
    }

    static canEnd(state: HydratedTexasPacificGameState, playerId: string): boolean {
        return state.isBuildingTrack(playerId)
    }
}

// Rulings, one cube per action: the decision ends by itself once nothing more can be done.
export class HydratedCompleteTrack
    extends HydratableAction<typeof CompleteTrack>
    implements CompleteTrack
{
    declare type: ActionType.CompleteTrack
    declare metadata?: TrackResult

    constructor(data: CompleteTrack) {
        super(data, CompleteTrackValidator)
    }

    apply(state: HydratedTexasPacificGameState, _context?: MachineContext) {
        this.metadata = finishTrack(state)
    }
}
