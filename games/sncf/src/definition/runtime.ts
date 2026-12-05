import { DefaultStateLogger, Visibility, type GameRuntime } from '@tabletop/common'
import {
    SncfGameState,
    SncfGameStateValidator,
    type HydratedSncfGameState,
    type SncfProjectedState
} from '../model/gameState.js'
import { SncfActionSchemas } from './actionSchemas.js'
import { SncfApiActions } from './apiActions.js'
import { SncfColors } from './colors.js'
import { SncfGameExploration } from './exploration.js'
import { SncfHydrator } from './hydrator.js'
import { SncfGameInitializer } from './initializer.js'
import { SncfProgression } from './progression.js'
import { SncfScoring } from './scoring.js'
import { SncfStateHandlers } from './stateHandlers.js'

export const SncfRuntime = {
    randomnessVersion: 1,
    initializer: new SncfGameInitializer(),
    exploration: new SncfGameExploration(),
    canonicalStateValidator: SncfGameStateValidator,
    hydrator: new SncfHydrator(),
    stateHandlers: SncfStateHandlers,
    apiActions: SncfApiActions,
    playerColors: SncfColors,
    // End of the Game: each seat's score, and how far the game has come, from public counts.
    scoring: new SncfScoring(),
    progression: new SncfProgression(),
    stateLogger: new DefaultStateLogger(),
    visibility: {
        state: Visibility.createProjector(SncfGameState),
        actions: Visibility.createActionProjector(SncfActionSchemas)
    }
} satisfies GameRuntime<SncfProjectedState, HydratedSncfGameState>
