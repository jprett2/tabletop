import { GameSession } from '@tabletop/frontend-components'
import type {
    HydratedBalkanRailwaysGameState,
    BalkanRailwaysGameState
} from '@tabletop/balkan-railways'

export class BalkanRailwaysGameSession extends GameSession<
    BalkanRailwaysGameState,
    HydratedBalkanRailwaysGameState
> {}
