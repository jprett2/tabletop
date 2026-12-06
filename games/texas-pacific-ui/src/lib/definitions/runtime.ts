import type { GameUIRuntime } from '@tabletop/frontend-components/definition/gameUiDefinition'
import type { HydratedTexasPacificGameState, TexasPacificGameState } from '@tabletop/texas-pacific'
import { TexasPacificRuntime } from '@tabletop/texas-pacific'
import { DefaultColorizer } from '@tabletop/frontend-components'
import { mountDynamicComponent } from '@tabletop/frontend-components/utils/dynamicComponent'
import GameTable from '../components/GameTable.svelte'
import { TexasPacificGameSession } from '$lib/model/session.svelte.js'
import '../../app.css'

export const TexasPacificUiRuntime: GameUIRuntime<
    TexasPacificGameState,
    HydratedTexasPacificGameState
> = {
    ...TexasPacificRuntime,
    gameUI: {
        component: GameTable,
        load: async () => GameTable,
        mount: mountDynamicComponent
    },
    sessionClass: TexasPacificGameSession,
    colorizer: new DefaultColorizer()
}
