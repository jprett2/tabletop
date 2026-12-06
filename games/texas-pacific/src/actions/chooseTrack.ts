import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { RailroadId } from '../components/railroads.js'
import { Decision } from '../components/rules.js'
import { ActionType } from '../definition/actions.js'
import { canTakeDecision, takeDecision } from '../model/decisions.js'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'
import { holdsShare } from '../model/network.js'

export type ChooseTrackMetadata = Type.Static<typeof ChooseTrackMetadata>
export const ChooseTrackMetadata = Type.Object({
    marker: Type.Integer()
})

export type ChooseTrack = Type.Static<typeof ChooseTrack>
export const ChooseTrack = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.ChooseTrack),
            playerId: Type.String(),
            metadata: Type.Optional(ChooseTrackMetadata),
            railroadId: Type.Optional(Type.Enum(RailroadId))
        })
    ])
)

export const ChooseTrackValidator = Compile(ChooseTrack)

export function isChooseTrack(action?: GameAction): action is ChooseTrack {
    return action?.type === ActionType.ChooseTrack
}

export class HydratedChooseTrack
    extends HydratableAction<typeof ChooseTrack>
    implements ChooseTrack
{
    declare type: ActionType.ChooseTrack
    declare playerId: string
    declare metadata?: ChooseTrackMetadata
    declare railroadId?: RailroadId

    constructor(data: ChooseTrack) {
        super(data, ChooseTrackValidator)
    }

    // Track Decision: the player names one railroad they hold a certificate of, which alone
    // builds this decision, or none (rulings: one railroad per Track Decision; doing nothing).
    // A railroad gone West never builds again.
    apply(state: HydratedTexasPacificGameState, _context?: MachineContext) {
        if (this.railroadId !== undefined) {
            const railroad = state.railroad(this.railroadId)
            assert(holdsShare(railroad, this.playerId), 'You hold no certificate of that railroad')
            assert(!railroad.wentWest, 'That railroad has gone West')
        }
        const marker = takeDecision(state, this.playerId, Decision.Track)
        if (this.railroadId !== undefined) {
            state.trackDecision = { railroadId: this.railroadId, built: [] }
        }
        this.metadata = { marker }
    }

    static canChooseTrack(state: HydratedTexasPacificGameState, playerId: string): boolean {
        return canTakeDecision(state, playerId, Decision.Track)
    }
}
