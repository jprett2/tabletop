import { DefaultStateLogger, type GameRuntime } from '@tabletop/common'
import {
    SpGameStateValidator,
    type HydratedSpGameState,
    type SpGameState
} from '../model/gameState.js'
import { SpApiActions } from './apiActions.js'
import { SpColors } from './colors.js'
import { SpHydrator } from './hydrator.js'
import { SpGameInitializer } from './initializer.js'
import { SpScoring } from './scoring.js'
import { SpStateHandlers } from './stateHandlers.js'

export const SpRuntime = {
    randomnessVersion: 1,
    initializer: new SpGameInitializer(),
    canonicalStateValidator: SpGameStateValidator,
    hydrator: new SpHydrator(),
    stateHandlers: SpStateHandlers,
    apiActions: SpApiActions,
    playerColors: SpColors,
    scoring: new SpScoring(),
    stateLogger: new DefaultStateLogger()
} satisfies GameRuntime<SpGameState, HydratedSpGameState>
