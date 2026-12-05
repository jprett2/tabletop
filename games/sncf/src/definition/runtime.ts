import { DefaultStateLogger, type GameRuntime } from '@tabletop/common'
import {
    SncfGameStateValidator,
    type HydratedSncfGameState,
    type SncfGameState
} from '../model/gameState.js'
import { SncfApiActions } from './apiActions.js'
import { SncfColors } from './colors.js'
import { SncfHydrator } from './hydrator.js'
import { SncfGameInitializer } from './initializer.js'
import { SncfScoring } from './scoring.js'
import { SncfStateHandlers } from './stateHandlers.js'

export const SncfRuntime = {
    randomnessVersion: 1,
    initializer: new SncfGameInitializer(),
    canonicalStateValidator: SncfGameStateValidator,
    hydrator: new SncfHydrator(),
    stateHandlers: SncfStateHandlers,
    apiActions: SncfApiActions,
    playerColors: SncfColors,
    scoring: new SncfScoring(),
    stateLogger: new DefaultStateLogger()
} satisfies GameRuntime<SncfGameState, HydratedSncfGameState>
