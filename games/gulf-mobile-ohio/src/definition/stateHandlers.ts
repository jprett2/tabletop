import {
    TerminalStateHandler,
    type HydratedAction,
    type MachineStateHandler
} from '@tabletop/common'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { EndedStateHandler } from '../stateHandlers/ended.js'
import { MachineState } from './states.js'

// Every state but Ended offers no action until the turn flow is built on the rule helpers.
export const GulfMobileOhioStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedGulfMobileOhioGameState>
> = {
    [MachineState.ChoosingAction]: new TerminalStateHandler(),
    [MachineState.Bidding]: new TerminalStateHandler(),
    [MachineState.ChoosingColour]: new TerminalStateHandler(),
    [MachineState.ChoosingHome]: new TerminalStateHandler(),
    [MachineState.Building]: new TerminalStateHandler(),
    [MachineState.PayingDividends]: new TerminalStateHandler(),
    [MachineState.Ended]: new EndedStateHandler()
}
