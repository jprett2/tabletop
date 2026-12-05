import {
    TerminalStateHandler,
    type HydratedAction,
    type MachineStateHandler
} from '@tabletop/common'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { BiddingStateHandler } from '../stateHandlers/bidding.js'
import { ChoosingActionStateHandler } from '../stateHandlers/choosingAction.js'
import { EndedStateHandler } from '../stateHandlers/ended.js'
import { MachineState } from './states.js'

export const GulfMobileOhioStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedGulfMobileOhioGameState>
> = {
    [MachineState.ChoosingAction]: new ChoosingActionStateHandler(),
    [MachineState.Bidding]: new BiddingStateHandler(),
    [MachineState.ChoosingColour]: new TerminalStateHandler(),
    [MachineState.ChoosingHome]: new TerminalStateHandler(),
    [MachineState.Building]: new TerminalStateHandler(),
    [MachineState.PayingDividends]: new TerminalStateHandler(),
    [MachineState.Ended]: new EndedStateHandler()
}
