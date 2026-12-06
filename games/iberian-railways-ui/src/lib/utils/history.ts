import type { GameAction } from '@tabletop/common'
import {
    isBuildNothing,
    isBuildTrack,
    isBuyNothing,
    isChooseAction,
    isCollectIncome,
    isEndGame,
    isEndTurn,
    isKeepLoans,
    isPayInterest,
    isPayOffLoan,
    isPurchaseInterest,
    type CardId
} from '@tabletop/iberian-railways'
import { cardsTurned, describeAction, type Namer } from './describeAction.js'

// The history panel's entries (the platform's history panel guide): turns, each a seat's turn in a
// numbered turn of the table, each a few lines. Every action sits in exactly one line; a card
// line that a build or a purchase set off holds none of its own.

export type HistoryLineKind = 'action' | 'card' | 'income' | 'pay-off' | 'out' | 'end'

export type HistoryLine = {
    key: string
    kind: HistoryLineKind
    actionIds: string[]
    parts: string[]
}

export type HistoryTurn = {
    key: string
    // The seat whose turn it was; none for the end of the game.
    playerId: string | undefined
    round: number
    lines: HistoryLine[]
}

// The panel's groups, newest first: a seat's turn in a numbered turn of the table, its lines in
// the order they happened.
export type HistoryTurnGroup = HistoryTurn

// The turn an action records in its metadata, from the round manager; never counted here.
export function roundOf(action: GameAction): number | undefined {
    if (
        isChooseAction(action) ||
        isBuildNothing(action) ||
        isBuyNothing(action) ||
        isKeepLoans(action) ||
        isPayOffLoan(action) ||
        isBuildTrack(action) ||
        isPurchaseInterest(action) ||
        isCollectIncome(action) ||
        isPayInterest(action) ||
        isEndTurn(action) ||
        isEndGame(action)
    ) {
        return action.metadata?.round
    }
    return undefined
}

export function lineText(line: HistoryLine): string {
    return line.parts.join(' · ')
}

// A pure fold of the actions, in index order, into turns: the choice, the build or purchase, the
// cards it turned face down, the income and interest in one line, a pay-off and a removal. The
// end of the game is a turn of its own. A lost card names its holder from the purchase that
// dealt it.
export function historyTurns(actions: readonly GameAction[], name: Namer): HistoryTurn[] {
    const turns: HistoryTurn[] = []
    const holders = new Map<CardId, string>()
    let turn: HistoryTurn | undefined

    const lastLine = (kind: HistoryLineKind) => turn?.lines.findLast((line) => line.kind === kind)

    const addLine = (kind: HistoryLineKind, action: GameAction, parts: string[]) => {
        if (parts.length === 0) {
            const last = turn?.lines.at(-1)
            if (last) {
                last.actionIds.push(action.id)
                return
            }
        }
        turn?.lines.push({ key: action.id, kind, actionIds: [action.id], parts })
    }

    const ordered = actions.toSorted((a, b) => (a.index ?? 0) - (b.index ?? 0))
    for (const action of ordered) {
        const round = roundOf(action)
        if (round === undefined) {
            continue
        }
        if (isChooseAction(action) || isEndGame(action) || !turn) {
            turn = {
                key: action.id,
                playerId: isEndGame(action) ? undefined : action.playerId,
                round,
                lines: []
            }
            turns.push(turn)
        }
        const parts = describeAction(action, name)
        if (isBuildTrack(action) || isPurchaseInterest(action)) {
            addLine('action', action, parts)
            for (const card of cardsTurned(action, name, (cardId) => holders.get(cardId))) {
                turn.lines.push({
                    key: `${action.id}-${card}`,
                    kind: 'card',
                    actionIds: [],
                    parts: [card]
                })
            }
            if (isPurchaseInterest(action)) {
                holders.set(action.cardId, action.playerId)
            }
        } else if (isPayInterest(action)) {
            const income = lastLine('income')
            if (income) {
                income.actionIds.push(action.id)
                income.parts.push(...parts)
            } else {
                addLine('income', action, parts)
            }
        } else if (isCollectIncome(action)) {
            addLine('income', action, parts)
        } else if (isPayOffLoan(action)) {
            addLine('pay-off', action, parts)
        } else if (isEndTurn(action) && parts.length > 0) {
            addLine('out', action, parts)
        } else if (isEndGame(action)) {
            addLine('end', action, parts.length > 0 ? parts : ['Game over'])
        } else {
            addLine('action', action, parts)
        }
    }
    return turns
}

// The turns newest first, each turn's lines in the order they happened.
export function historyTurnGroups(actions: readonly GameAction[], name: Namer): HistoryTurnGroup[] {
    return historyTurns(actions, name).toReversed()
}

// The line that holds an action, for the band in History View.
export function lineHolding(
    turns: readonly HistoryTurn[],
    actionId: string
): HistoryLine | undefined {
    for (const turn of turns) {
        const line = turn.lines.find((each) => each.actionIds.includes(actionId))
        if (line) {
            return line
        }
    }
    return undefined
}
