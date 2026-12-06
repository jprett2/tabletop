import { DefaultStateLogger, type GameRuntime } from '@tabletop/common'
import {
    TexasPacificGameStateValidator,
    type HydratedTexasPacificGameState,
    type TexasPacificGameState
} from '../model/gameState.js'
import { TexasPacificApiActions } from './apiActions.js'
import { TexasPacificColors } from './colors.js'
import { TexasPacificGameExploration } from './exploration.js'
import { TexasPacificHydrator } from './hydrator.js'
import { TexasPacificGameInitializer } from './initializer.js'
import { TexasPacificProgression } from './progression.js'
import { TexasPacificScoring } from './scoring.js'
import { TexasPacificStateHandlers } from './stateHandlers.js'

export const TexasPacificRuntime = {
    randomnessVersion: 1,
    exploration: new TexasPacificGameExploration(),
    initializer: new TexasPacificGameInitializer(),
    canonicalStateValidator: TexasPacificGameStateValidator,
    hydrator: new TexasPacificHydrator(),
    stateHandlers: TexasPacificStateHandlers,
    apiActions: TexasPacificApiActions,
    playerColors: TexasPacificColors,
    scoring: new TexasPacificScoring(),
    progression: new TexasPacificProgression(),
    stateLogger: new DefaultStateLogger()
} satisfies GameRuntime<TexasPacificGameState, HydratedTexasPacificGameState>
