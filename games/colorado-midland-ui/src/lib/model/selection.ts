import { setStagedSelectionValue, type StagedSelectionState } from '@tabletop/frontend-components'
import type { HexId, RailroadId } from '@tabletop/colorado-midland'

// An action chosen that takes more than one press: starting a railroad (a colour group, then a
// city) or shutting a mine down (the mine, then the replacement).
export type StagedAction = 'start' | 'shutDown'

// The turn's choices made on the table before an action is sent: the action, the colour group to
// start, the mine to shut down, and the hex whose railroad the player is choosing in the popup.
export type TurnValues = {
    action: StagedAction
    group: RailroadId
    mine: string
    hex: HexId
}

export type TurnSelection = StagedSelectionState<TurnValues>

export const TurnStageOrder = [
    'action',
    'group',
    'mine',
    'hex'
] as const satisfies readonly (keyof TurnValues)[]
type MissingStages = Exclude<keyof TurnValues, (typeof TurnStageOrder)[number]>
const coverage: MissingStages extends never ? true : never = true
void coverage

function stage<Stage extends keyof TurnValues>(
    selection: TurnSelection,
    stageName: Stage,
    value: TurnValues[Stage]
): TurnSelection {
    return setStagedSelectionValue<TurnValues, Stage>(
        selection,
        TurnStageOrder,
        stageName,
        value,
        'manual'
    )
}

export function stageAction(selection: TurnSelection, action: StagedAction): TurnSelection {
    return stage(selection, 'action', action)
}

export function stageGroup(selection: TurnSelection, groupId: RailroadId): TurnSelection {
    return stage(selection, 'group', groupId)
}

export function stageMine(selection: TurnSelection, mineId: string): TurnSelection {
    return stage(selection, 'mine', mineId)
}

export function stageHex(selection: TurnSelection, hexId: HexId): TurnSelection {
    return stage(selection, 'hex', hexId)
}
