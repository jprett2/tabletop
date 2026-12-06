import type {
    ActionSpace,
    HexKind,
    HydratedIberianRailwaysGameState
} from '@tabletop/iberian-railways'
import { cardViews, type CardStatus } from './businessInterests.js'

export type HeldCard = { cardId: string; name: string; kind: HexKind; status: CardStatus }

// One player's card in the players panel: their money, cubes left and last action, the cards
// they hold, and whether they are to act, out or insolvent.
export type PlayerCard = {
    playerId: string
    cash: number
    income: number
    loans: number
    interest: number
    cubes: number
    lastAction: ActionSpace
    cards: HeldCard[]
    toAct: boolean
    out: boolean
    insolvent: boolean
}

// Every player in the turn manager's order. A player at the most loans shows insolvent until the
// end of their turn removes them; once out they show out.
export function playerCards(state: HydratedIberianRailwaysGameState): PlayerCard[] {
    const acting = state.result ? undefined : state.turnManager.currentTurn()?.playerId
    const cards = cardViews(state)
    return state.turnManager.turnOrder.map((playerId) => {
        const player = state.getPlayerState(playerId)
        const out = state.out.includes(playerId)
        return {
            playerId,
            cash: player.cash,
            income: player.income,
            loans: player.loans,
            interest: player.interestDue,
            cubes: state.supplyOf(playerId),
            lastAction: player.lastAction,
            cards: cards
                .filter((card) => card.holder === playerId)
                .map(({ cardId, name, kind, status }) => ({ cardId, name, kind, status })),
            toAct: playerId === acting,
            out,
            insolvent: !out && player.isInsolvent
        }
    })
}
