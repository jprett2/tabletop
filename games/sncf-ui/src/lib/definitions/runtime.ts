import type { GameUIRuntime } from '@tabletop/frontend-components/definition/gameUiDefinition'
import type { HydratedSncfGameState, SncfProjectedState } from '@tabletop/sncf'
import { SncfRuntime } from '@tabletop/sncf'
import { mountDynamicComponent } from '@tabletop/frontend-components/utils/dynamicComponent'
import GameTable from '../components/GameTable.svelte'
import { SncfGameSession } from '$lib/model/session.svelte.js'
import { SncfColorizer } from './colorizer.js'
import { SncfSeatPalette } from './seatPalette.js'
import '../../app.css'

export const SncfUiRuntime: GameUIRuntime<SncfProjectedState, HydratedSncfGameState> = {
    ...SncfRuntime,
    gameUI: {
        component: GameTable,
        load: async () => GameTable,
        mount: mountDynamicComponent
    },
    sessionClass: SncfGameSession,
    colorizer: new SncfColorizer(),
    playerColorPalette: SncfSeatPalette
}
