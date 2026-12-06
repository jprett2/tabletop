import * as Type from 'typebox'

// The four action boxes a player's locomotive moves between.
export enum ActionSpace {
    Start = 'start',
    Expand = 'expand',
    Merge = 'merge',
    Purchase = 'purchase'
}

export const ActionSpaceSchema = Type.Enum(ActionSpace)

export const ACTION_SPACES: readonly ActionSpace[] = [
    ActionSpace.Start,
    ActionSpace.Expand,
    ActionSpace.Merge,
    ActionSpace.Purchase
]

// The actions that place track.
export type BuildAction = ActionSpace.Start | ActionSpace.Expand | ActionSpace.Merge

export const BUILD_ACTIONS: readonly BuildAction[] = [
    ActionSpace.Start,
    ActionSpace.Expand,
    ActionSpace.Merge
]

export function isBuildAction(space: ActionSpace): space is BuildAction {
    return BUILD_ACTIONS.some((action) => action === space)
}
