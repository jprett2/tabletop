import { setStagedSelectionValue, type StagedSelectionState } from '@tabletop/frontend-components'

// An action chosen on its first press, before its railroad is: chartering a railroad, auctioning a
// Common share, or a Presidential Expansion.
export type StagedAction = 'charter' | 'common' | 'presidential'

// The turn's choices made on the table before an action is sent.
export type TurnValues = {
    action: StagedAction
}

export type TurnSelection = StagedSelectionState<TurnValues>

export const TurnStageOrder = ['action'] as const satisfies readonly (keyof TurnValues)[]
type MissingStages = Exclude<keyof TurnValues, (typeof TurnStageOrder)[number]>
const coverage: MissingStages extends never ? true : never = true
void coverage

export function stageAction(selection: TurnSelection, action: StagedAction): TurnSelection {
    return setStagedSelectionValue<TurnValues, 'action'>(
        selection,
        TurnStageOrder,
        'action',
        action,
        'manual'
    )
}
