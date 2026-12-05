import {
    TerminalStateHandler,
    type HydratedAction,
    type MachineStateHandler
} from '@tabletop/common'
import type { HydratedSpGameState } from '../model/gameState.js'
import { MachineState } from './states.js'

export const SpStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedSpGameState>
> = {
    [MachineState.InitialAuction]: new TerminalStateHandler(),
    [MachineState.FreeBuild]: new TerminalStateHandler(),
    [MachineState.OfferingStock]: new TerminalStateHandler(),
    [MachineState.BuildingTrack]: new TerminalStateHandler(),
    [MachineState.SaleNegotiation]: new TerminalStateHandler(),
    [MachineState.PayingDividends]: new TerminalStateHandler(),
    [MachineState.BullMarketCard]: new TerminalStateHandler(),
    [MachineState.BullMarketOffer]: new TerminalStateHandler(),
    [MachineState.BullMarketAuction]: new TerminalStateHandler(),
    [MachineState.EndOfRound]: new TerminalStateHandler(),
    [MachineState.EndOfGame]: new TerminalStateHandler()
}
