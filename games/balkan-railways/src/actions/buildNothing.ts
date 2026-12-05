import { GameAction, HydratableAction, type MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ActionType } from '../definition/actions.js'
import type { HydratedBalkanRailwaysGameState } from '../model/gameState.js'

export type BuildNothing = Type.Static<typeof BuildNothing>
export const BuildNothing = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.BuildNothing),
            playerId: Type.String()
        })
    ])
)

export const BuildNothingValidator = Compile(BuildNothing)

export function isBuildNothing(action?: GameAction): action is BuildNothing {
    return action?.type === ActionType.BuildNothing
}

// After choosing Start, Expand or Merge a player may build nothing (rules-interpretations.md,
// Choosing an action).
export class HydratedBuildNothing
    extends HydratableAction<typeof BuildNothing>
    implements BuildNothing
{
    declare type: ActionType.BuildNothing
    declare playerId: string

    constructor(data: BuildNothing) {
        super(data, BuildNothingValidator)
    }

    apply(_state: HydratedBalkanRailwaysGameState, _context?: MachineContext) {}
}
