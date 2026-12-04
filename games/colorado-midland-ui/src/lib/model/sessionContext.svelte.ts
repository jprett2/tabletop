import { createGameSessionContext } from '@tabletop/frontend-components'
import { ColoradoMidlandGameSession } from './session.svelte.js'

const [getContext, setContext] = createGameSessionContext<ColoradoMidlandGameSession>()

export function setGameSession(session: ColoradoMidlandGameSession) {
    setContext(session)
}

export function getGameSession(): ColoradoMidlandGameSession {
    return getContext()
}
