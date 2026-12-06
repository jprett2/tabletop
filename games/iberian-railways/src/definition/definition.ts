import { defineGame } from '@tabletop/common'
import type {
    IberianRailwaysGameState,
    HydratedIberianRailwaysGameState
} from '../model/gameState.js'
import { IberianRailwaysInfo } from './info.js'
import { IberianRailwaysRuntime } from './runtime.js'

export const Definition = defineGame<IberianRailwaysGameState, HydratedIberianRailwaysGameState>({
    info: IberianRailwaysInfo,
    runtime: IberianRailwaysRuntime
})
