import {
    gameClientCapabilities,
    type GameUiDefinition
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { IberianRailwaysInfo } from '@tabletop/iberian-railways'
import type {
    IberianRailwaysGameState,
    HydratedIberianRailwaysGameState
} from '@tabletop/iberian-railways'
import coverImg from '$lib/images/cover.webp'

export const UiDefinition: GameUiDefinition<
    IberianRailwaysGameState,
    HydratedIberianRailwaysGameState
> = {
    info: {
        ...IberianRailwaysInfo,
        thumbnailUrl: coverImg,
        clientCapabilities: gameClientCapabilities()
    },
    runtime: async () => {
        return (await import('./runtime.js')).IberianRailwaysUiRuntime
    }
}
