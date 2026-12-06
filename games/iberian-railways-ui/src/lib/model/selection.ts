import {
    clearStagedSelectionAtOrAfter,
    setStagedSelectionValue,
    type StagedSelectionState
} from '@tabletop/frontend-components'
import type { CardId, HexId } from '@tabletop/iberian-railways'

// The turn's presses made on the table before an action is sent: up to eight cubes towards a
// build, in the order pressed, or the card picked for a Purchase.
export type TurnValues = {
    cube1: HexId
    cube2: HexId
    cube3: HexId
    cube4: HexId
    cube5: HexId
    cube6: HexId
    cube7: HexId
    cube8: HexId
    card: CardId
}

export type TurnSelection = StagedSelectionState<TurnValues>

export const TurnStageOrder = [
    'cube1',
    'cube2',
    'cube3',
    'cube4',
    'cube5',
    'cube6',
    'cube7',
    'cube8',
    'card'
] as const satisfies readonly (keyof TurnValues)[]
type MissingStages = Exclude<keyof TurnValues, (typeof TurnStageOrder)[number]>
const coverage: MissingStages extends never ? true : never = true
void coverage

const CUBE_STAGES = [
    'cube1',
    'cube2',
    'cube3',
    'cube4',
    'cube5',
    'cube6',
    'cube7',
    'cube8'
] as const

export const MAX_STAGED_CUBES = CUBE_STAGES.length

export function stagedCubes(selection: TurnSelection): HexId[] {
    return CUBE_STAGES.flatMap((stage) => {
        const entry = selection[stage]
        return entry ? [entry.value] : []
    })
}

export function addCube(selection: TurnSelection, hexId: HexId): TurnSelection {
    const stage = CUBE_STAGES[stagedCubes(selection).length]
    return setStagedSelectionValue<TurnValues, typeof stage>(
        selection,
        TurnStageOrder,
        stage,
        hexId,
        'manual'
    )
}

// A staged cube taken back: the cubes staged after it move up one place, in their order.
export function removeCube(selection: TurnSelection, hexId: HexId): TurnSelection {
    const kept = stagedCubes(selection).filter((staged) => staged !== hexId)
    const cleared = clearStagedSelectionAtOrAfter<TurnValues, 'cube1'>(
        selection,
        TurnStageOrder,
        'cube1'
    )
    return kept.reduce(addCube, cleared)
}

export function selectedCard(selection: TurnSelection): CardId | undefined {
    return selection.card?.value
}

export function selectCard(selection: TurnSelection, cardId: CardId): TurnSelection {
    return setStagedSelectionValue<TurnValues, 'card'>(
        selection,
        TurnStageOrder,
        'card',
        cardId,
        'manual'
    )
}
