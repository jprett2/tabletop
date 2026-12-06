import {
    TerminalStateHandler,
    type HydratedAction,
    type MachineStateHandler
} from '@tabletop/common'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'
import { EndOfGameStateHandler } from '../stateHandlers/endOfGame.js'
import { MachineState } from './states.js'

// Every state but EndOfGame offers no action until the turn flow is built on the rule helpers.
export const TexasPacificStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedTexasPacificGameState>
> = {
    [MachineState.ShareBidding]: new TerminalStateHandler(),
    [MachineState.ChoosingDecision]: new TerminalStateHandler(),
    [MachineState.BuildingTrack]: new TerminalStateHandler(),
    [MachineState.ResolvingEvents]: new TerminalStateHandler(),
    [MachineState.EndOfGame]: new EndOfGameStateHandler()
}
