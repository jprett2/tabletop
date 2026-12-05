import { defineGame } from '@tabletop/common'
import type { HydratedSpGameState, SpGameState } from '../model/gameState.js'
import { SpInfo } from './info.js'
import { SpRuntime } from './runtime.js'

export const Definition = defineGame<SpGameState, HydratedSpGameState>({
    info: SpInfo,
    runtime: SpRuntime
})
