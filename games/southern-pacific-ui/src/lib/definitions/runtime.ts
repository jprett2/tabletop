import type { GameUIRuntime } from '@tabletop/frontend-components/definition/gameUiDefinition'
import { SpRuntime, type HydratedSpGameState, type SpGameState } from '@tabletop/southern-pacific'
import { mountDynamicComponent } from '@tabletop/frontend-components/utils/dynamicComponent'
import GameTable from '../components/GameTable.svelte'
import { SpGameSession } from '$lib/model/session.svelte.js'
import { SpColorizer } from './colorizer.js'
import { SpSeatPalette } from './seatPalette.js'
import '../../app.css'

export const SpUiRuntime: GameUIRuntime<SpGameState, HydratedSpGameState> = {
    ...SpRuntime,
    gameUI: {
        component: GameTable,
        load: async () => GameTable,
        mount: mountDynamicComponent
    },
    sessionClass: SpGameSession,
    colorizer: new SpColorizer(),
    playerColorPalette: SpSeatPalette
}
