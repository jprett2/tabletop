import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { RailroadId } from '../maps/types.js'
import type { HydratedSpGameState } from '../model/gameState.js'

export type EndRoundMetadata = Type.Static<typeof EndRoundMetadata>
export const EndRoundMetadata = Type.Object({
    round: Type.Number(),
    railroadsOutOfCubes: Type.Array(Type.Enum(RailroadId)),
    allSharesHeld: Type.Boolean(),
    gameEnds: Type.Boolean()
})

export type EndRound = Type.Static<typeof EndRound>
export const EndRound = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.EndRound),
            metadata: Type.Optional(EndRoundMetadata)
        })
    ])
)

export const EndRoundValidator = Compile(EndRound)

export function isEndRound(action?: GameAction): action is EndRound {
    return action?.type === ActionType.EndRound
}

// The round ends after the Bull Market, and only then are the end conditions checked: a railroad
// with every track cube on the board, or every share held by players.
export class HydratedEndRound extends HydratableAction<typeof EndRound> implements EndRound {
    declare type: ActionType.EndRound
    declare metadata?: EndRoundMetadata

    constructor(data: EndRound) {
        super(data, EndRoundValidator)
    }

    apply(state: HydratedSpGameState, _context?: MachineContext) {
        assert(state.machineState === MachineState.EndOfRound, 'The round is not over')
        const round = state.roundNumber()
        state.roundManager.endRound(state.actionCount)
        this.metadata = {
            round,
            railroadsOutOfCubes: state.railroadsOutOfCubes(),
            allSharesHeld: state.allSharesHeld(),
            gameEnds: state.endConditionMet()
        }
    }
}
