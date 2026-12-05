import {
    gameClientCapabilities,
    type GameUiDefinition
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { GulfMobileOhioInfo } from '@tabletop/gulf-mobile-ohio'
import type {
    GulfMobileOhioGameState,
    HydratedGulfMobileOhioGameState
} from '@tabletop/gulf-mobile-ohio'
import coverImg from '$lib/images/cover.webp'

export const UiDefinition: GameUiDefinition<
    GulfMobileOhioGameState,
    HydratedGulfMobileOhioGameState
> = {
    info: {
        ...GulfMobileOhioInfo,
        thumbnailUrl: coverImg,
        clientCapabilities: gameClientCapabilities()
    },
    runtime: async () => {
        return (await import('./runtime.js')).GulfMobileOhioUiRuntime
    }
}
