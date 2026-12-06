import type { HydratedAction, MachineStateHandler } from '@tabletop/common'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'
import { BuildingTrackStateHandler } from '../stateHandlers/buildingTrack.js'
import { ChoosingDecisionStateHandler } from '../stateHandlers/choosingDecision.js'
import { EndOfGameStateHandler } from '../stateHandlers/endOfGame.js'
import { ResolvingEventsStateHandler } from '../stateHandlers/resolvingEvents.js'
import { ShareBiddingStateHandler } from '../stateHandlers/shareBidding.js'
import { MachineState } from './states.js'

export const TexasPacificStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedTexasPacificGameState>
> = {
    [MachineState.ShareBidding]: new ShareBiddingStateHandler(),
    [MachineState.ChoosingDecision]: new ChoosingDecisionStateHandler(),
    [MachineState.BuildingTrack]: new BuildingTrackStateHandler(),
    [MachineState.ResolvingEvents]: new ResolvingEventsStateHandler(),
    [MachineState.EndOfGame]: new EndOfGameStateHandler()
}
