import {
    gameClientCapabilities,
    type GameUiDefinition
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { SncfInfo } from '@tabletop/sncf'
import type { SncfProjectedState, HydratedSncfGameState } from '@tabletop/sncf'
import coverImg from '$lib/images/cover.webp'

export const UiDefinition: GameUiDefinition<SncfProjectedState, HydratedSncfGameState> = {
    info: {
        ...SncfInfo,
        thumbnailUrl: coverImg,
        clientCapabilities: gameClientCapabilities()
    },
    runtime: async () => {
        return (await import('./runtime.js')).SncfUiRuntime
    }
}
