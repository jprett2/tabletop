import { GameAction, HydratableAction, assert, type MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ACTION_SPACES, ActionSpace, ActionSpaceSchema } from '../data/actionSpaces.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'
import { RoundMetadata } from './round.js'

export type ChooseAction = Type.Static<typeof ChooseAction>
export const ChooseAction = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.ChooseAction),
            playerId: Type.String(),
            space: ActionSpaceSchema,
            metadata: Type.Optional(RoundMetadata)
        })
    ])
)

export const ChooseActionValidator = Compile(ChooseAction)

export function isChooseAction(action?: GameAction): action is ChooseAction {
    return action?.type === ActionType.ChooseAction
}

export class HydratedChooseAction
    extends HydratableAction<typeof ChooseAction>
    implements ChooseAction
{
    declare type: ActionType.ChooseAction
    declare playerId: string
    declare space: ActionSpace
    declare metadata?: RoundMetadata

    constructor(data: ChooseAction) {
        super(data, ChooseActionValidator)
    }

    apply(state: HydratedIberianRailwaysGameState, _context?: MachineContext) {
        assert(
            HydratedChooseAction.choosableSpaces(state, this.playerId).includes(this.space),
            `${this.playerId} may not choose ${this.space}`
        )
        state.getPlayerState(this.playerId).lastAction = this.space
        this.metadata = { round: state.currentRoundNumber() }
    }

    // Any box but the one holding the player's locomotive (rules-interpretations.md, Choosing an
    // action).
    static choosableSpaces(
        state: HydratedIberianRailwaysGameState,
        playerId: string
    ): ActionSpace[] {
        if (state.turnPlayerId() !== playerId || state.out.includes(playerId)) {
            return []
        }
        const { lastAction } = state.getPlayerState(playerId)
        return ACTION_SPACES.filter((space) => space !== lastAction)
    }
}
