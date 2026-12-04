import { defineGame } from '@tabletop/common'
import type {
    ColoradoMidlandGameState,
    HydratedColoradoMidlandGameState
} from '../model/gameState.js'
import { ColoradoMidlandInfo } from './info.js'
import { ColoradoMidlandRuntime } from './runtime.js'

export const Definition = defineGame<ColoradoMidlandGameState, HydratedColoradoMidlandGameState>({
    info: ColoradoMidlandInfo,
    runtime: ColoradoMidlandRuntime
})
