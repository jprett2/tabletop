import type { HydratedAction, MachineStateHandler } from '@tabletop/common'
import type { HydratedBalkanRailwaysGameState } from '../model/gameState.js'
import { ChoosingActionStateHandler } from '../stateHandlers/choosingAction.js'
import { PlaceholderStateHandler } from '../stateHandlers/placeholder.js'
import { MachineState } from './states.js'

export const BalkanRailwaysStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedBalkanRailwaysGameState>
> = {
    [MachineState.ChoosingAction]: new ChoosingActionStateHandler(),
    [MachineState.Building]: new PlaceholderStateHandler(MachineState.Building),
    [MachineState.Purchasing]: new PlaceholderStateHandler(MachineState.Purchasing),
    [MachineState.ChoosingOrientExpressRoute]: new PlaceholderStateHandler(
        MachineState.ChoosingOrientExpressRoute
    ),
    [MachineState.PayingOff]: new PlaceholderStateHandler(MachineState.PayingOff),
    [MachineState.EndingTurn]: new PlaceholderStateHandler(MachineState.EndingTurn),
    [MachineState.Ended]: new PlaceholderStateHandler(MachineState.Ended)
}
