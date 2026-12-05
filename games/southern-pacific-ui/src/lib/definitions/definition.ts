import {
    gameClientCapabilities,
    type GameUiDefinition
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { SpInfo } from '@tabletop/southern-pacific'
import type { HydratedSpGameState, SpGameState } from '@tabletop/southern-pacific'
import coverImg from '$lib/images/cover.webp'

export const UiDefinition: GameUiDefinition<SpGameState, HydratedSpGameState> = {
    info: {
        ...SpInfo,
        thumbnailUrl: coverImg,
        clientCapabilities: gameClientCapabilities()
    },
    runtime: async () => {
        return (await import('./runtime.js')).SpUiRuntime
    }
}
