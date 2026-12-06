import { GameSession } from '@tabletop/frontend-components'
import type { HydratedTexasPacificGameState, TexasPacificGameState } from '@tabletop/texas-pacific'

export class TexasPacificGameSession extends GameSession<
    TexasPacificGameState,
    HydratedTexasPacificGameState
> {}
