import { GameSession } from '@tabletop/frontend-components'
import type { HydratedSncfGameState, SncfGameState } from '@tabletop/sncf'

export class SncfGameSession extends GameSession<SncfGameState, HydratedSncfGameState> {}
