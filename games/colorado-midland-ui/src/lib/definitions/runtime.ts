import type { GameUIRuntime } from '@tabletop/frontend-components/definition/gameUiDefinition'
import type {
    HydratedColoradoMidlandGameState,
    ColoradoMidlandGameState
} from '@tabletop/colorado-midland'
import { ColoradoMidlandRuntime } from '@tabletop/colorado-midland'
import { mountDynamicComponent } from '@tabletop/frontend-components/utils/dynamicComponent'
import GameTable from '../components/GameTable.svelte'
import { ColoradoMidlandGameSession } from '$lib/model/session.svelte.js'
import { ColoradoMidlandColorizer } from './colorizer.js'
import { ColoradoMidlandSeatPalette } from './seatPalette.js'
import '../../app.css'

export const ColoradoMidlandUiRuntime: GameUIRuntime<
    ColoradoMidlandGameState,
    HydratedColoradoMidlandGameState
> = {
    ...ColoradoMidlandRuntime,
    gameUI: {
        component: GameTable,
        load: async () => GameTable,
        mount: mountDynamicComponent
    },
    sessionClass: ColoradoMidlandGameSession,
    colorizer: new ColoradoMidlandColorizer(),
    playerColorPalette: ColoradoMidlandSeatPalette
}
