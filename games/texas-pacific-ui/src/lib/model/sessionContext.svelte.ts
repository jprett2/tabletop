import { createGameSessionContext } from '@tabletop/frontend-components'
import { TexasPacificGameSession } from './session.svelte.js'

const [getContext, setContext] = createGameSessionContext<TexasPacificGameSession>()

export function setGameSession(session: TexasPacificGameSession) {
    setContext(session)
}

export function getGameSession(): TexasPacificGameSession {
    return getContext()
}
