import {
    gameClientCapabilities,
    type GameUiDefinition
} from '@tabletop/frontend-components/definition/gameUiDefinition'
import { TexasPacificInfo } from '@tabletop/texas-pacific'
import type { HydratedTexasPacificGameState, TexasPacificGameState } from '@tabletop/texas-pacific'
import coverImg from '$lib/images/cover.webp'

export const UiDefinition: GameUiDefinition<TexasPacificGameState, HydratedTexasPacificGameState> =
    {
        info: {
            ...TexasPacificInfo,
            thumbnailUrl: coverImg,
            clientCapabilities: gameClientCapabilities()
        },
        runtime: async () => {
            return (await import('./runtime.js')).TexasPacificUiRuntime
        }
    }
