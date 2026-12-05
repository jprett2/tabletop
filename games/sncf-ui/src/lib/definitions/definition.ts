import {
    gameClientCapabilities,
    type GameUiDefinition
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { SncfInfo } from '@tabletop/sncf'
import type { SncfGameState, HydratedSncfGameState } from '@tabletop/sncf'
import coverImg from '$lib/images/cover.svg'

export const UiDefinition: GameUiDefinition<SncfGameState, HydratedSncfGameState> = {
    info: {
        ...SncfInfo,
        thumbnailUrl: coverImg,
        clientCapabilities: gameClientCapabilities()
    },
    runtime: async () => {
        return (await import('./runtime.js')).SncfUiRuntime
    }
}
