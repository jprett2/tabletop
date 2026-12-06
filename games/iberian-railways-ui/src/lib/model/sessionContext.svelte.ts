import { createGameSessionContext } from '@tabletop/frontend-components'
import { IberianRailwaysGameSession } from './session.svelte.js'

const [getContext, setContext] = createGameSessionContext<IberianRailwaysGameSession>()

export function setGameSession(session: IberianRailwaysGameSession) {
    setContext(session)
}

export function getGameSession(): IberianRailwaysGameSession {
    return getContext()
}
