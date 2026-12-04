import {
    TerminalStateHandler,
    type HydratedAction,
    type MachineStateHandler
} from '@tabletop/common'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { EndedStateHandler } from '../stateHandlers/ended.js'
import { MachineState } from './states.js'

// Every state but Ended offers no action until the round flow is built on the rule helpers.
export const ColoradoMidlandStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedColoradoMidlandGameState>
> = {
    [MachineState.ChoosingFirstRailroad]: new TerminalStateHandler(),
    [MachineState.FillingMineTrack]: new TerminalStateHandler(),
    [MachineState.ChoosingAction]: new TerminalStateHandler(),
    [MachineState.Building]: new TerminalStateHandler(),
    [MachineState.EndingRound]: new TerminalStateHandler(),
    [MachineState.ReplacingMines]: new TerminalStateHandler(),
    [MachineState.Ended]: new EndedStateHandler()
}
