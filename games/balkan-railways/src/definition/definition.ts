import { defineGame } from '@tabletop/common'
import type {
    BalkanRailwaysGameState,
    HydratedBalkanRailwaysGameState
} from '../model/gameState.js'
import { BalkanRailwaysInfo } from './info.js'
import { BalkanRailwaysRuntime } from './runtime.js'

export const Definition = defineGame<BalkanRailwaysGameState, HydratedBalkanRailwaysGameState>({
    info: BalkanRailwaysInfo,
    runtime: BalkanRailwaysRuntime
})
