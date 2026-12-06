import type { GameUIRuntime } from '@tabletop/frontend-components/definition/gameUiDefinition'
import type {
    IberianRailwaysGameState,
    HydratedIberianRailwaysGameState
} from '@tabletop/iberian-railways'
import { IberianRailwaysRuntime } from '@tabletop/iberian-railways'
import { mountDynamicComponent } from '@tabletop/frontend-components/utils/dynamicComponent'
import { IberianRailwaysGameColorizer } from './colorizer.js'
import { IberianRailwaysSeatPalette } from './seatPalette.js'
import GameTable from '../components/GameTable.svelte'
import { IberianRailwaysGameSession } from '$lib/model/session.svelte.js'
import '../../app.css'

export const IberianRailwaysUiRuntime: GameUIRuntime<
    IberianRailwaysGameState,
    HydratedIberianRailwaysGameState
> = {
    ...IberianRailwaysRuntime,
    gameUI: {
        component: GameTable,
        load: async () => GameTable,
        mount: mountDynamicComponent
    },
    sessionClass: IberianRailwaysGameSession,
    colorizer: new IberianRailwaysGameColorizer(),
    playerColorPalette: IberianRailwaysSeatPalette
}
