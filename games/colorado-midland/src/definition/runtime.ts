import { DefaultStateLogger, type GameRuntime } from '@tabletop/common'
import {
    ColoradoMidlandGameStateValidator,
    type HydratedColoradoMidlandGameState,
    type ColoradoMidlandGameState
} from '../model/gameState.js'
import { ColoradoMidlandApiActions } from './apiActions.js'
import { ColoradoMidlandColors } from './colors.js'
import { ColoradoMidlandHydrator } from './hydrator.js'
import { ColoradoMidlandGameInitializer } from './initializer.js'
import { ColoradoMidlandScoring } from './scoring.js'
import { ColoradoMidlandStateHandlers } from './stateHandlers.js'

export const ColoradoMidlandRuntime = {
    randomnessVersion: 1,
    initializer: new ColoradoMidlandGameInitializer(),
    canonicalStateValidator: ColoradoMidlandGameStateValidator,
    hydrator: new ColoradoMidlandHydrator(),
    stateHandlers: ColoradoMidlandStateHandlers,
    apiActions: ColoradoMidlandApiActions,
    playerColors: ColoradoMidlandColors,
    scoring: new ColoradoMidlandScoring(),
    stateLogger: new DefaultStateLogger()
} satisfies GameRuntime<ColoradoMidlandGameState, HydratedColoradoMidlandGameState>
