import { setStagedSelectionValue, type StagedSelectionState } from '@tabletop/frontend-components'
import type { HexId } from '@tabletop/colorado-midland'

// The turn's choices made on the table before an action is sent: the hex whose railroad the
// player is choosing in the popup beside it.
export type TurnValues = {
    hex: HexId
}

export type TurnSelection = StagedSelectionState<TurnValues>

export const TurnStageOrder = ['hex'] as const satisfies readonly (keyof TurnValues)[]
type MissingStages = Exclude<keyof TurnValues, (typeof TurnStageOrder)[number]>
const coverage: MissingStages extends never ? true : never = true
void coverage

export function stageHex(selection: TurnSelection, hexId: HexId): TurnSelection {
    return setStagedSelectionValue<TurnValues, 'hex'>(
        selection,
        TurnStageOrder,
        'hex',
        hexId,
        'manual'
    )
}
