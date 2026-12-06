import { GameSession } from '@tabletop/frontend-components'
import type {
    HydratedIberianRailwaysGameState,
    IberianRailwaysGameState
} from '@tabletop/iberian-railways'

export class IberianRailwaysGameSession extends GameSession<
    IberianRailwaysGameState,
    HydratedIberianRailwaysGameState
> {}
