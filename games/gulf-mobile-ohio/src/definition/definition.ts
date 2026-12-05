import { defineGame } from '@tabletop/common'
import type {
    GulfMobileOhioGameState,
    HydratedGulfMobileOhioGameState
} from '../model/gameState.js'
import { GulfMobileOhioInfo } from './info.js'
import { GulfMobileOhioRuntime } from './runtime.js'

export const Definition = defineGame<GulfMobileOhioGameState, HydratedGulfMobileOhioGameState>({
    info: GulfMobileOhioInfo,
    runtime: GulfMobileOhioRuntime
})
