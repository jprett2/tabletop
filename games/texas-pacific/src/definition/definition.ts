import { defineGame } from '@tabletop/common'
import type { HydratedTexasPacificGameState, TexasPacificGameState } from '../model/gameState.js'
import { TexasPacificInfo } from './info.js'
import { TexasPacificRuntime } from './runtime.js'

export const Definition = defineGame<TexasPacificGameState, HydratedTexasPacificGameState>({
    info: TexasPacificInfo,
    runtime: TexasPacificRuntime
})
