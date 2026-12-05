import type { GameUIRuntime } from '@tabletop/frontend-components/definition/gameUiDefinition'
import type {
    BalkanRailwaysGameState,
    HydratedBalkanRailwaysGameState
} from '@tabletop/balkan-railways'
import { BalkanRailwaysRuntime } from '@tabletop/balkan-railways'
import { mountDynamicComponent } from '@tabletop/frontend-components/utils/dynamicComponent'
import { BalkanRailwaysGameColorizer } from './colorizer.js'
import { BalkanRailwaysSeatPalette } from './seatPalette.js'
import GameTable from '../components/GameTable.svelte'
import { BalkanRailwaysGameSession } from '$lib/model/session.svelte.js'
import '../../app.css'

export const BalkanRailwaysUiRuntime: GameUIRuntime<
    BalkanRailwaysGameState,
    HydratedBalkanRailwaysGameState
> = {
    ...BalkanRailwaysRuntime,
    gameUI: {
        component: GameTable,
        load: async () => GameTable,
        mount: mountDynamicComponent
    },
    sessionClass: BalkanRailwaysGameSession,
    colorizer: new BalkanRailwaysGameColorizer(),
    playerColorPalette: BalkanRailwaysSeatPalette
}
