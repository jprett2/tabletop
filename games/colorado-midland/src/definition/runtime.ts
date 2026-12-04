import { DefaultStateLogger, type GameRuntime } from '@tabletop/common'
import {
    ColoradoMidlandGameStateValidator,
    type HydratedColoradoMidlandGameState,
    type ColoradoMidlandGameState
} from '../model/gameState.js'
import { ColoradoMidlandApiActions } from './apiActions.js'
import { ColoradoMidlandColors } from './colors.js'
import { ColoradoMidlandGameExploration } from './exploration.js'
import { ColoradoMidlandHydrator } from './hydrator.js'
import { ColoradoMidlandGameInitializer } from './initializer.js'
import { ColoradoMidlandProgression } from './progression.js'
import { ColoradoMidlandScoring } from './scoring.js'
import { ColoradoMidlandStateHandlers } from './stateHandlers.js'

// Nothing a player sees is hidden: Holdings are public and the set-aside claims are deducible. The
// deal draws from the protected stream at setup only, so the runtime registers no `visibility`.
export const ColoradoMidlandRuntime = {
    randomnessVersion: 1,
    exploration: new ColoradoMidlandGameExploration(),
    initializer: new ColoradoMidlandGameInitializer(),
    canonicalStateValidator: ColoradoMidlandGameStateValidator,
    hydrator: new ColoradoMidlandHydrator(),
    stateHandlers: ColoradoMidlandStateHandlers,
    apiActions: ColoradoMidlandApiActions,
    playerColors: ColoradoMidlandColors,
    // Victory points, the only value the end of game ranks by; ties share the win.
    scoring: new ColoradoMidlandScoring(),
    progression: new ColoradoMidlandProgression(),
    stateLogger: new DefaultStateLogger()
} satisfies GameRuntime<ColoradoMidlandGameState, HydratedColoradoMidlandGameState>
