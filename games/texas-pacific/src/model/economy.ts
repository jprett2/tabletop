import { DECISIONS, DECISION_STEPS_TO_END, Decision } from '../components/rules.js'
import { RAILROAD_IDS, RailroadId } from '../components/railroads.js'
import type { DecisionMarkers, TexasPacificGameState } from './gameState.js'
import {
    findRailroad,
    isOpen,
    railroadIncome,
    sharesLeft,
    sharesSold,
    type BoardState
} from './network.js'
import { minimumBid } from './shareAuction.js'

export const DECISIONS_IN_END_FOR_DIVIDENDS = 2

export type DecisionBoard = Pick<TexasPacificGameState, 'decisions' | 'railroads'>

// General Dividends and Go West: income divided by the certificates sold, rounded up.
export function dividendPerShare(board: BoardState, railroadId: RailroadId): number {
    const sold = sharesSold(findRailroad(board, railroadId))
    return sold === 0 ? 0 : Math.ceil(railroadIncome(board, railroadId) / sold)
}

// Rulings, which certificates Stock may offer: any railroad's unsold certificate, a railroad
// gone West included; the T&P's only once it has opened.
export function offerRefusal(board: BoardState, railroadId: RailroadId): string | undefined {
    if (railroadId === RailroadId.TP && !isOpen(board, railroadId)) {
        return 'The T&P has not opened'
    }
    if (sharesLeft(findRailroad(board, railroadId)) === 0) {
        return 'That railroad has no unsold certificate'
    }
    return undefined
}

export function offerableRailroads(board: BoardState): RailroadId[] {
    return RAILROAD_IDS.filter((railroadId) => offerRefusal(board, railroadId) === undefined)
}

// Rulings, Stock is a must-act Decision: the chooser must open at the minimum, so only the
// certificates whose minimum they can pay may be offered.
export function affordableOffers(board: BoardState, cash: number): RailroadId[] {
    return offerableRailroads(board).filter((railroadId) => minimumBid(board, railroadId) <= cash)
}

// Turn: a marker in End has taken all its moves.
export function isInEnd(decisions: DecisionMarkers, decision: Decision): boolean {
    return decisions[decision] === DECISION_STEPS_TO_END[decision]
}

// Turn: a Decision whose marker is in End cannot be taken; Stock only when the player can open
// an auction (rulings: Stock is a must-act Decision). Ranch and Track may do nothing.
export function availableDecisions(board: DecisionBoard, cash: number): Decision[] {
    return DECISIONS.filter(
        (decision) =>
            !isInEnd(board.decisions, decision) &&
            (decision !== Decision.Stock || affordableOffers(board, cash).length > 0)
    )
}

// Turn: General Dividends are paid once two Decision markers are in End.
export function generalDividendsDue(decisions: DecisionMarkers): boolean {
    const inEnd = DECISIONS.filter((decision) => isInEnd(decisions, decision))
    return inEnd.length >= DECISIONS_IN_END_FOR_DIVIDENDS
}
