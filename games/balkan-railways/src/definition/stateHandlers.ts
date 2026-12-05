import type { HydratedAction, MachineStateHandler } from '@tabletop/common'
import type { HydratedBalkanRailwaysGameState } from '../model/gameState.js'
import { BuildingStateHandler } from '../stateHandlers/building.js'
import { ChoosingActionStateHandler } from '../stateHandlers/choosingAction.js'
import { PlaceholderStateHandler } from '../stateHandlers/placeholder.js'
import { PurchasingStateHandler } from '../stateHandlers/purchasing.js'
import { MachineState } from './states.js'

export const BalkanRailwaysStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedBalkanRailwaysGameState>
> = {
    [MachineState.ChoosingAction]: new ChoosingActionStateHandler(),
    [MachineState.Building]: new BuildingStateHandler(),
    [MachineState.Purchasing]: new PurchasingStateHandler(),
    [MachineState.ChoosingOrientExpressRoute]: new PlaceholderStateHandler(
        MachineState.ChoosingOrientExpressRoute
    ),
    [MachineState.CollectingIncome]: new PlaceholderStateHandler(MachineState.CollectingIncome),
    [MachineState.PayingOff]: new PlaceholderStateHandler(MachineState.PayingOff),
    [MachineState.EndingTurn]: new PlaceholderStateHandler(MachineState.EndingTurn),
    [MachineState.Ended]: new PlaceholderStateHandler(MachineState.Ended)
}
