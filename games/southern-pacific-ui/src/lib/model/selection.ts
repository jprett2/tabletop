import { setStagedSelectionValue, type StagedSelectionState } from '@tabletop/frontend-components'

// Buying track: the link pressed on the board, whose price the buyer then names.
export type PurchaseSelectionValues = {
    link: string
}

export type PurchaseSelection = StagedSelectionState<PurchaseSelectionValues>

export const PurchaseStageOrder = [
    'link'
] as const satisfies readonly (keyof PurchaseSelectionValues)[]
type MissingStages = Exclude<keyof PurchaseSelectionValues, (typeof PurchaseStageOrder)[number]>
const stageCoverage: MissingStages extends never ? true : never = true
void stageCoverage

export function selectPurchaseLink(selection: PurchaseSelection, linkId: string) {
    return setStagedSelectionValue<PurchaseSelectionValues, 'link'>(
        selection,
        PurchaseStageOrder,
        'link',
        linkId,
        'manual'
    )
}
