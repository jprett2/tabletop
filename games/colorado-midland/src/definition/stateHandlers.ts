import type { HydratedAction, MachineStateHandler } from '@tabletop/common'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { BuildingStateHandler } from '../stateHandlers/building.js'
import { ChoosingActionStateHandler } from '../stateHandlers/choosingAction.js'
import { ChoosingFirstRailroadStateHandler } from '../stateHandlers/choosingFirstRailroad.js'
import { EndedStateHandler } from '../stateHandlers/ended.js'
import { EndingRoundStateHandler } from '../stateHandlers/endingRound.js'
import { FillingMineTrackStateHandler } from '../stateHandlers/fillingMineTrack.js'
import { ReplacingMinesStateHandler } from '../stateHandlers/replacingMines.js'
import { MachineState } from './states.js'

export const ColoradoMidlandStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedColoradoMidlandGameState>
> = {
    [MachineState.ChoosingFirstRailroad]: new ChoosingFirstRailroadStateHandler(),
    [MachineState.FillingMineTrack]: new FillingMineTrackStateHandler(),
    [MachineState.ChoosingAction]: new ChoosingActionStateHandler(),
    [MachineState.Building]: new BuildingStateHandler(),
    [MachineState.EndingRound]: new EndingRoundStateHandler(),
    [MachineState.ReplacingMines]: new ReplacingMinesStateHandler(),
    [MachineState.Ended]: new EndedStateHandler()
}
