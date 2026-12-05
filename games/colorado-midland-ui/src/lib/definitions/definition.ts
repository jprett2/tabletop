import {
    gameClientCapabilities,
    type GameUiDefinition
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { ColoradoMidlandInfo } from '@tabletop/colorado-midland'
import type {
    ColoradoMidlandGameState,
    HydratedColoradoMidlandGameState
} from '@tabletop/colorado-midland'
import coverImg from '$lib/images/cover.webp'

export const UiDefinition: GameUiDefinition<
    ColoradoMidlandGameState,
    HydratedColoradoMidlandGameState
> = {
    info: {
        ...ColoradoMidlandInfo,
        thumbnailUrl: coverImg,
        clientCapabilities: gameClientCapabilities()
    },
    runtime: async () => {
        return (await import('./runtime.js')).ColoradoMidlandUiRuntime
    }
}
