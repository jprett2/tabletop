import { DefaultStateLogger, type GameRuntime } from '@tabletop/common'
import {
    TexasPacificGameStateValidator,
    type HydratedTexasPacificGameState,
    type TexasPacificGameState
} from '../model/gameState.js'
import { TexasPacificApiActions } from './apiActions.js'
import { TexasPacificColors } from './colors.js'
import { TexasPacificHydrator } from './hydrator.js'
import { TexasPacificGameInitializer } from './initializer.js'
import { TexasPacificStateHandlers } from './stateHandlers.js'

export const TexasPacificRuntime = {
    randomnessVersion: 1,
    initializer: new TexasPacificGameInitializer(),
    canonicalStateValidator: TexasPacificGameStateValidator,
    hydrator: new TexasPacificHydrator(),
    stateHandlers: TexasPacificStateHandlers,
    apiActions: TexasPacificApiActions,
    playerColors: TexasPacificColors,
    stateLogger: new DefaultStateLogger()
} satisfies GameRuntime<TexasPacificGameState, HydratedTexasPacificGameState>
