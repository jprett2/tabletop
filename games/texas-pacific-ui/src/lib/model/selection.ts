import type { GameAction } from '@tabletop/common'
import { setStagedSelectionValue, type StagedSelectionState } from '@tabletop/frontend-components'
import {
    Decision,
    isChooseRanch,
    isChooseStock,
    isChooseTrack,
    type RailroadId
} from '@tabletop/texas-pacific'

export type TurnValues = {
    decision: Decision
    stockRailroad: RailroadId
}

export type TurnSelection = StagedSelectionState<TurnValues>

export const TurnStageOrder = [
    'decision',
    'stockRailroad'
] as const satisfies readonly (keyof TurnValues)[]
type MissingStages = Exclude<keyof TurnValues, (typeof TurnStageOrder)[number]>
const coverage: MissingStages extends never ? true : never = true
void coverage

export function stageDecision(selection: TurnSelection, decision: Decision): TurnSelection {
    return setStagedSelectionValue<TurnValues, 'decision'>(
        selection,
        TurnStageOrder,
        'decision',
        decision,
        'manual'
    )
}

export function stageStockRailroad(
    selection: TurnSelection,
    railroadId: RailroadId
): TurnSelection {
    return setStagedSelectionValue<TurnValues, 'stockRailroad'>(
        selection,
        TurnStageOrder,
        'stockRailroad',
        railroadId,
        'manual'
    )
}

// The stages a Decision action was built from, to stage again when that action is undone.
export type DecisionStages = { decision: Decision; stockRailroad?: RailroadId }

export function decisionStages(action: GameAction): DecisionStages | undefined {
    if (isChooseStock(action)) {
        return { decision: Decision.Stock, stockRailroad: action.railroadId }
    }
    if (isChooseRanch(action)) {
        return { decision: Decision.Ranch }
    }
    if (isChooseTrack(action)) {
        return { decision: Decision.Track }
    }
    return undefined
}

export function stagesOf(stages: DecisionStages): TurnSelection {
    const decided = stageDecision({}, stages.decision)
    return stages.stockRailroad === undefined
        ? decided
        : stageStockRailroad(decided, stages.stockRailroad)
}
