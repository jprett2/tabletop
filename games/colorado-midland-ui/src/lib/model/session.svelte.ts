import { GameSession } from '@tabletop/frontend-components'
import type {
    HydratedColoradoMidlandGameState,
    ColoradoMidlandGameState
} from '@tabletop/colorado-midland'

export class ColoradoMidlandGameSession extends GameSession<
    ColoradoMidlandGameState,
    HydratedColoradoMidlandGameState
> {}
