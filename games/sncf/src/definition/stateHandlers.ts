import {
    TerminalStateHandler,
    type HydratedAction,
    type MachineStateHandler
} from '@tabletop/common'
import type { HydratedSncfGameState } from '../model/gameState.js'
import { EndOfGameStateHandler } from '../stateHandlers/endOfGame.js'
import { MachineState } from './states.js'

// Every state but EndOfGame offers no action until the turn flow is built on the rule helpers.
export const SncfStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedSncfGameState>
> = {
    [MachineState.ChoosingAction]: new TerminalStateHandler(),
    [MachineState.Building]: new TerminalStateHandler(),
    [MachineState.Buying]: new TerminalStateHandler(),
    [MachineState.EndOfGame]: new EndOfGameStateHandler()
}
