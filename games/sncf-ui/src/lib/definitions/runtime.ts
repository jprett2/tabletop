import type { GameUIRuntime } from '@tabletop/frontend-components/definition/gameUiDefinition'
import type { HydratedSncfGameState, SncfGameState } from '@tabletop/sncf'
import { SncfRuntime } from '@tabletop/sncf'
import { DefaultColorizer } from '@tabletop/frontend-components'
import { mountDynamicComponent } from '@tabletop/frontend-components/utils/dynamicComponent'
import GameTable from '../components/GameTable.svelte'
import { SncfGameSession } from '$lib/model/session.svelte.js'
import '../../app.css'

export const SncfUiRuntime: GameUIRuntime<SncfGameState, HydratedSncfGameState> = {
    ...SncfRuntime,
    gameUI: {
        component: GameTable,
        load: async () => GameTable,
        mount: mountDynamicComponent
    },
    sessionClass: SncfGameSession,
    colorizer: new DefaultColorizer()
}
