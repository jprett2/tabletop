import type { GameAction } from '@tabletop/common'
import {
    isBuildNothing,
    isBuildTrack,
    isBuyNothing,
    isChooseAction,
    isChooseOrientExpressRoute,
    isCollectIncome,
    isEndGame,
    isEndTurn,
    isKeepLoans,
    isPayInterest,
    isPayOffLoan,
    isPurchaseInterest
} from '@tabletop/balkan-railways'
import { cardsTurned, describeAction, type Namer } from './describeAction.js'

// The history panel's entries (the platform's history panel guide): rounds, each a list of turns,
// each turn a few lines. Every action sits in exactly one line; a card line that a build or a
// purchase set off holds none of its own.

export type HistoryLineKind = 'action' | 'card' | 'route' | 'income' | 'turn-end' | 'end'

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

export type HistoryRound = { round: number; turns: HistoryTurn[] }

// The round an action records in its metadata, from the round manager; never counted here.
export function roundOf(action: GameAction): number | undefined {
    if (
        isChooseAction(action) ||
        isBuildNothing(action) ||
        isBuyNothing(action) ||
        isKeepLoans(action) ||
        isPayOffLoan(action) ||
        isBuildTrack(action) ||
        isPurchaseInterest(action) ||
        isChooseOrientExpressRoute(action) ||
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

// A pure fold of the actions, in index order, into turns: the choice and what it led to, the cards
// it turned face down, the Orient Express claim, the income line, and the end of the turn when it
// raised the build limit or removed the player. The end of the game is a turn of its own.
export function historyTurns(actions: readonly GameAction[], name: Namer): HistoryTurn[] {
    const turns: HistoryTurn[] = []
    let turn: HistoryTurn | undefined

    const lastLine = (kind: HistoryLineKind) => turn?.lines.findLast((line) => line.kind === kind)

    const addLine = (kind: HistoryLineKind, action: GameAction, parts: string[]) => {
        const line: HistoryLine = { key: action.id, kind, actionIds: [action.id], parts }
        turn?.lines.push(line)
        return line
    }

    const joinLine = (line: HistoryLine, action: GameAction) => {
        line.actionIds.push(action.id)
        line.parts.push(...describeAction(action, name))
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
        if (isChooseAction(action)) {
            addLine('action', action, describeAction(action, name))
        } else if (
            isBuildTrack(action) ||
            isBuildNothing(action) ||
            isPurchaseInterest(action) ||
            isBuyNothing(action)
        ) {
            const line = lastLine('action')
            if (line) {
                joinLine(line, action)
            } else {
                addLine('action', action, describeAction(action, name))
            }
            for (const card of cardsTurned(action)) {
                turn.lines.push({
                    key: `${action.id}-${card}`,
                    kind: 'card',
                    actionIds: [],
                    parts: [card]
                })
            }
        } else if (isChooseOrientExpressRoute(action)) {
            addLine('route', action, describeAction(action, name))
        } else if (isCollectIncome(action)) {
            addLine('income', action, describeAction(action, name))
        } else if (isEndGame(action)) {
            addLine('end', action, describeAction(action, name))
        } else {
            // Interest, the pay-off answer and an end of turn that says nothing join the income
            // line; an end of turn that raised the limit or removed the player has its own.
            const parts = describeAction(action, name)
            const income = lastLine('income')
            if (isEndTurn(action) && parts.length > 0) {
                addLine('turn-end', action, parts)
            } else if (income) {
                joinLine(income, action)
            } else {
                addLine('turn-end', action, parts)
            }
        }
    }
    return turns
}

// The turns grouped by round, the newest round first and the newest turn first in it; each turn's
// lines stay in the order they happened.
export function historyRounds(actions: readonly GameAction[], name: Namer): HistoryRound[] {
    const rounds: HistoryRound[] = []
    for (const turn of historyTurns(actions, name)) {
        const round = rounds.find((each) => each.round === turn.round)
        if (round) {
            round.turns.unshift(turn)
        } else {
            rounds.unshift({ round: turn.round, turns: [turn] })
        }
    }
    return rounds.toSorted((a, b) => b.round - a.round)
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
