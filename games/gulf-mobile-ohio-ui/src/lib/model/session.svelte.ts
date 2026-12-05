import { GameSession } from '@tabletop/frontend-components'
import type {
    HydratedGulfMobileOhioGameState,
    GulfMobileOhioGameState
} from '@tabletop/gulf-mobile-ohio'

export class GulfMobileOhioGameSession extends GameSession<
    GulfMobileOhioGameState,
    HydratedGulfMobileOhioGameState
> {}
