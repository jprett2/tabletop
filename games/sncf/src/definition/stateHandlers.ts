import type { HydratedAction, MachineStateHandler } from '@tabletop/common'
import type { HydratedSncfGameState } from '../model/gameState.js'
import { BuildingStateHandler } from '../stateHandlers/building.js'
import { BuyingStateHandler } from '../stateHandlers/buying.js'
import { ChoosingActionStateHandler } from '../stateHandlers/choosingAction.js'
import { EndOfGameStateHandler } from '../stateHandlers/endOfGame.js'
import { MachineState } from './states.js'

export const SncfStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedSncfGameState>
> = {
    [MachineState.ChoosingAction]: new ChoosingActionStateHandler(),
    [MachineState.Building]: new BuildingStateHandler(),
    [MachineState.Buying]: new BuyingStateHandler(),
    [MachineState.EndOfGame]: new EndOfGameStateHandler()
}
