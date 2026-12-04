import {
    TerminalStateHandler,
    type HydratedAction,
    type MachineStateHandler
} from '@tabletop/common'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { BuildingStateHandler } from '../stateHandlers/building.js'
import { ChoosingActionStateHandler } from '../stateHandlers/choosingAction.js'
import { ChoosingFirstRailroadStateHandler } from '../stateHandlers/choosingFirstRailroad.js'
import { EndedStateHandler } from '../stateHandlers/ended.js'
import { FillingMineTrackStateHandler } from '../stateHandlers/fillingMineTrack.js'
import { MachineState } from './states.js'

// The round's end offers no action until it is built on the mine rules.
export const ColoradoMidlandStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedColoradoMidlandGameState>
> = {
    [MachineState.ChoosingFirstRailroad]: new ChoosingFirstRailroadStateHandler(),
    [MachineState.FillingMineTrack]: new FillingMineTrackStateHandler(),
    [MachineState.ChoosingAction]: new ChoosingActionStateHandler(),
    [MachineState.Building]: new BuildingStateHandler(),
    [MachineState.EndingRound]: new TerminalStateHandler(),
    [MachineState.ReplacingMines]: new TerminalStateHandler(),
    [MachineState.Ended]: new EndedStateHandler()
}
