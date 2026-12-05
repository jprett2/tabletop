import { createGameSessionContext } from '@tabletop/frontend-components'
import { BalkanRailwaysGameSession } from './session.svelte.js'

const [getContext, setContext] = createGameSessionContext<BalkanRailwaysGameSession>()

export function setGameSession(session: BalkanRailwaysGameSession) {
    setContext(session)
}

export function getGameSession(): BalkanRailwaysGameSession {
    return getContext()
}
