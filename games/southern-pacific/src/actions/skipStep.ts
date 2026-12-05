import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { RailroadId } from '../maps/types.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { OperationStep } from '../model/operation.js'
import { assertOperatingPresident, isOperatingPresident } from './operating.js'

export type SkipStepMetadata = Type.Static<typeof SkipStepMetadata>
export const SkipStepMetadata = Type.Object({
    step: Type.Enum(OperationStep),
    round: Type.Number()
})

export type SkipStep = Type.Static<typeof SkipStep>
export const SkipStep = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.SkipStep),
            playerId: Type.String(),
            metadata: Type.Optional(SkipStepMetadata),
            railroadId: Type.Enum(RailroadId)
        })
    ])
)

export const SkipStepValidator = Compile(SkipStep)

export function isSkipStep(action?: GameAction): action is SkipStep {
    return action?.type === ActionType.SkipStep
}

export class HydratedSkipStep extends HydratableAction<typeof SkipStep> implements SkipStep {
    declare type: ActionType.SkipStep
    declare playerId: string
    declare metadata?: SkipStepMetadata
    declare railroadId: RailroadId

    constructor(data: SkipStep) {
        super(data, SkipStepValidator)
    }

    apply(state: HydratedSpGameState, _context?: MachineContext) {
        assertOperatingPresident(state, this.playerId, this.railroadId)
        assert(state.auction === undefined, 'A share is being auctioned')
        this.metadata = { step: HydratedSkipStep.skippedStep(state), round: state.roundNumber() }
    }

    private static skippedStep(state: HydratedSpGameState): OperationStep {
        switch (state.machineState) {
            case MachineState.OfferingStock:
                return OperationStep.OfferStock
            case MachineState.PayingDividends:
                return OperationStep.PayDividends
            default:
                throw new Error(`Nothing can be skipped in ${state.machineState}`)
        }
    }

    static canSkip(state: HydratedSpGameState, playerId: string): boolean {
        return state.auction === undefined && isOperatingPresident(state, playerId)
    }
}
