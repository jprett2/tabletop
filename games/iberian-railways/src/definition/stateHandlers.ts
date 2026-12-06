import type { HydratedAction, MachineStateHandler } from '@tabletop/common'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'
import { PlaceholderStateHandler } from '../stateHandlers/placeholder.js'
import { MachineState } from './states.js'

export const IberianRailwaysStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedIberianRailwaysGameState>
> = {
    [MachineState.ChoosingAction]: new PlaceholderStateHandler(MachineState.ChoosingAction),
    [MachineState.Building]: new PlaceholderStateHandler(MachineState.Building),
    [MachineState.Purchasing]: new PlaceholderStateHandler(MachineState.Purchasing),
    [MachineState.PayingOff]: new PlaceholderStateHandler(MachineState.PayingOff),
    [MachineState.EndingTurn]: new PlaceholderStateHandler(MachineState.EndingTurn),
    [MachineState.Ended]: new PlaceholderStateHandler(MachineState.Ended)
}
