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
    [MachineState.InitialAuction]: new TerminalStateHandler()
}
