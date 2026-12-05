import { defineGame } from '@tabletop/common'
import type { SncfProjectedState, HydratedSncfGameState } from '../model/gameState.js'
import { SncfInfo } from './info.js'
import { SncfRuntime } from './runtime.js'

export const Definition = defineGame<SncfProjectedState, HydratedSncfGameState>({
    info: SncfInfo,
    runtime: SncfRuntime
})
