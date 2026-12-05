import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { RailroadId } from '../maps/types.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { assertOperatingPresident, isOperatingPresident } from './operating.js'

export type FinishTrackMetadata = Type.Static<typeof FinishTrackMetadata>
export const FinishTrackMetadata = Type.Object({
    round: Type.Number()
})

// Ends Build/Buy: the President's Done, or taken without asking once nothing more can be built
// or bought.
export type FinishTrack = Type.Static<typeof FinishTrack>
export const FinishTrack = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.FinishTrack),
            playerId: Type.String(),
            metadata: Type.Optional(FinishTrackMetadata),
            railroadId: Type.Enum(RailroadId)
        })
    ])
)

export const FinishTrackValidator = Compile(FinishTrack)

export function isFinishTrack(action?: GameAction): action is FinishTrack {
    return action?.type === ActionType.FinishTrack
}

export class HydratedFinishTrack
    extends HydratableAction<typeof FinishTrack>
    implements FinishTrack
{
    declare type: ActionType.FinishTrack
    declare playerId: string
    declare metadata?: FinishTrackMetadata
    declare railroadId: RailroadId

    constructor(data: FinishTrack) {
        super(data, FinishTrackValidator)
    }

    apply(state: HydratedSpGameState, _context?: MachineContext) {
        assertOperatingPresident(state, this.playerId, this.railroadId)
        this.metadata = { round: state.roundNumber() }
    }

    static canFinish(state: HydratedSpGameState, playerId: string): boolean {
        return isOperatingPresident(state, playerId)
    }
}
