import { createGameSessionContext } from '@tabletop/frontend-components'
import { GulfMobileOhioGameSession } from './session.svelte.js'

const [getContext, setContext] = createGameSessionContext<GulfMobileOhioGameSession>()

export function setGameSession(session: GulfMobileOhioGameSession) {
    setContext(session)
}

export function getGameSession(): GulfMobileOhioGameSession {
    return getContext()
}
