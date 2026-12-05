import { createGameSessionContext } from '@tabletop/frontend-components'
import { SncfGameSession } from './session.svelte.js'

const [getContext, setContext] = createGameSessionContext<SncfGameSession>()

export function setGameSession(session: SncfGameSession) {
    setContext(session)
}

export function getGameSession(): SncfGameSession {
    return getContext()
}
