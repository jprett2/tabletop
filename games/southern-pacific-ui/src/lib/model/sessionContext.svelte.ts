import { createGameSessionContext } from '@tabletop/frontend-components'
import type { SpGameSession } from './session.svelte.js'

const [getContext, setContext] = createGameSessionContext<SpGameSession>()

export function setGameSession(session: SpGameSession) {
    setContext(session)
}

export function getGameSession(): SpGameSession {
    return getContext()
}
