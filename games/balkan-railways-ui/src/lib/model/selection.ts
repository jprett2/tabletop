import {
    clearStagedSelectionAtOrAfter,
    pushStagedSelectionValue,
    setStagedSelectionValue,
    type StagedSelectionState
} from '@tabletop/frontend-components'
import type { HexId, RailwayRef } from '@tabletop/balkan-railways'

// The turn's presses made on the table before an action is sent: up to eight cubes towards a
// build, in the order pressed, and the railways picked for the Orient Express route.
export type TurnValues = {
    cube1: HexId
    cube2: HexId
    cube3: HexId
    cube4: HexId
    cube5: HexId
    cube6: HexId
    cube7: HexId
    cube8: HexId
    route: readonly RailwayRef[]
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
    'route'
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

export function removeLastCube(selection: TurnSelection): TurnSelection {
    const stage = CUBE_STAGES[stagedCubes(selection).length - 1]
    return clearStagedSelectionAtOrAfter<TurnValues, typeof stage>(selection, TurnStageOrder, stage)
}

export function routePicks(selection: TurnSelection): readonly RailwayRef[] {
    return selection.route?.value ?? []
}

export function addRoutePick(selection: TurnSelection, railway: RailwayRef): TurnSelection {
    return pushStagedSelectionValue<TurnValues, 'route'>(selection, TurnStageOrder, 'route', [
        ...routePicks(selection),
        railway
    ])
}
