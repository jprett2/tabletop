import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import { Decision } from '../components/rules.js'
import { ActionType } from '../definition/actions.js'
import { canTakeDecision, takeDecision } from '../model/decisions.js'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'
import { ranchRefusal, ranchesTaken } from '../model/ranches.js'

export type ChooseRanchMetadata = Type.Static<typeof ChooseRanchMetadata>
export const ChooseRanchMetadata = Type.Object({
    marker: Type.Integer(),
    ranchesTaken: Type.Integer({ minimum: 0 })
})

export type ChooseRanch = Type.Static<typeof ChooseRanch>
export const ChooseRanch = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.ChooseRanch),
            playerId: Type.String(),
            metadata: Type.Optional(ChooseRanchMetadata),
            hexId: Type.Optional(Type.String())
        })
    ])
)

export const ChooseRanchValidator = Compile(ChooseRanch)

export function isChooseRanch(action?: GameAction): action is ChooseRanch {
    return action?.type === ActionType.ChooseRanch
}

export class HydratedChooseRanch
    extends HydratableAction<typeof ChooseRanch>
    implements ChooseRanch
{
    declare type: ActionType.ChooseRanch
    declare playerId: string
    declare metadata?: ChooseRanchMetadata
    declare hexId?: string

    constructor(data: ChooseRanch) {
        super(data, ChooseRanchValidator)
    }

    // Ranch: the player takes the marker of one ranch a railroad has reached and keeps it, or
    // takes none (rulings: which ranches may be taken; doing nothing).
    apply(state: HydratedTexasPacificGameState, _context?: MachineContext) {
        if (this.hexId !== undefined) {
            const refusal = ranchRefusal(state, this.hexId)
            if (refusal !== undefined) throw new Error(refusal)
        }
        const marker = takeDecision(state, this.playerId, Decision.Ranch)
        if (this.hexId !== undefined) {
            const taken = this.hexId
            state.ranchesOnMap = state.ranchesOnMap.filter((hexId) => hexId !== taken)
            state.getPlayerState(this.playerId).ranches += 1
        }
        this.metadata = { marker, ranchesTaken: ranchesTaken(state) }
    }

    static canChooseRanch(state: HydratedTexasPacificGameState, playerId: string): boolean {
        return canTakeDecision(state, playerId, Decision.Ranch)
    }
}
