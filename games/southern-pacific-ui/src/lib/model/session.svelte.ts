import { GameSession } from '@tabletop/frontend-components'
import type { HydratedSpGameState, SpGameState } from '@tabletop/southern-pacific'

export class SpGameSession extends GameSession<SpGameState, HydratedSpGameState> {}
