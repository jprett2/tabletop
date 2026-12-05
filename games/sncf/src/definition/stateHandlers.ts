import {
    TerminalStateHandler,
    type HydratedAction,
    type MachineStateHandler
} from '@tabletop/common'
import type { HydratedSncfGameState } from '../model/gameState.js'
import { BuildingStateHandler } from '../stateHandlers/building.js'
import { ChoosingActionStateHandler } from '../stateHandlers/choosingAction.js'
import { EndOfGameStateHandler } from '../stateHandlers/endOfGame.js'
import { MachineState } from './states.js'

// Buying offers no action until Sell and Buy Stock is built on the rule helpers.
export const SncfStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedSncfGameState>
> = {
    [MachineState.ChoosingAction]: new ChoosingActionStateHandler(),
    [MachineState.Building]: new BuildingStateHandler(),
    [MachineState.Buying]: new TerminalStateHandler(),
    [MachineState.EndOfGame]: new EndOfGameStateHandler()
}
