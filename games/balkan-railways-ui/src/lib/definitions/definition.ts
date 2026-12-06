import {
    gameClientCapabilities,
    type GameUiDefinition
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { BalkanRailwaysInfo } from '@tabletop/balkan-railways'
import type {
    BalkanRailwaysGameState,
    HydratedBalkanRailwaysGameState
} from '@tabletop/balkan-railways'
import coverImg from '$lib/images/cover.webp'

export const UiDefinition: GameUiDefinition<
    BalkanRailwaysGameState,
    HydratedBalkanRailwaysGameState
> = {
    info: {
        ...BalkanRailwaysInfo,
        thumbnailUrl: coverImg,
        clientCapabilities: gameClientCapabilities()
    },
    runtime: async () => {
        return (await import('./runtime.js')).BalkanRailwaysUiRuntime
    }
}
