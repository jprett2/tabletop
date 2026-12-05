import type { GameUIRuntime } from '@tabletop/frontend-components/definition/gameUiDefinition'
import type {
    HydratedGulfMobileOhioGameState,
    GulfMobileOhioGameState
} from '@tabletop/gulf-mobile-ohio'
import { GulfMobileOhioRuntime } from '@tabletop/gulf-mobile-ohio'
import { mountDynamicComponent } from '@tabletop/frontend-components/utils/dynamicComponent'
import GameTable from '../components/GameTable.svelte'
import { GulfMobileOhioGameSession } from '$lib/model/session.svelte.js'
import { GulfMobileOhioColorizer } from './colorizer.js'
import { GulfMobileOhioSeatPalette } from './seatPalette.js'
import '../../app.css'

export const GulfMobileOhioUiRuntime: GameUIRuntime<
    GulfMobileOhioGameState,
    HydratedGulfMobileOhioGameState
> = {
    ...GulfMobileOhioRuntime,
    gameUI: {
        component: GameTable,
        load: async () => GameTable,
        mount: mountDynamicComponent
    },
    sessionClass: GulfMobileOhioGameSession,
    colorizer: new GulfMobileOhioColorizer(),
    playerColorPalette: GulfMobileOhioSeatPalette
}
