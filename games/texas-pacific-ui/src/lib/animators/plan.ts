import type { GameAction } from '@tabletop/common'
import {
    RAILROAD_IDS,
    isAwardShare,
    isChooseRanch,
    isGoWest,
    isPayGeneralDividends,
    type HexId,
    type RailroadId
} from '@tabletop/texas-pacific'
import { cardView } from '$lib/utils/cards.js'
import { cashKey, incomeKey, trackKey, treasuryKey, type State } from './motion.svelte.js'

// What each state change shows, read from the step's states and the action's own record: the
// session views the table draws, never the DOM.

export type CubePlace = { hexId: HexId; railroadId: RailroadId }

function cubesOf(state: State): CubePlace[] {
    return state.railroads.flatMap((railroad) =>
        railroad.track.map((hexId) => ({ hexId, railroadId: railroad.id }))
    )
}

function sameCube(a: CubePlace, b: CubePlace): boolean {
    return a.hexId === b.hexId && a.railroadId === b.railroadId
}

/**
 * The cubes a step puts on the map (a built cube, the T&P's cube in Dallas) and takes off it (a
 * railroad gone West, an Undo).
 */
export function cubeChanges(
    from: State,
    to: State
): { arriving: CubePlace[]; leaving: CubePlace[] } {
    const before = cubesOf(from)
    const after = cubesOf(to)
    return {
        arriving: after.filter((cube) => !before.some((held) => sameCube(held, cube))),
        leaving: before.filter((cube) => !after.some((held) => sameCube(held, cube)))
    }
}

/** A figure the table shows, under its key, before and after the step. */
export type FigureChange = { key: string; from: number; to: number }

/** Every figure the step changes: each seat's cash, and each railroad's treasury, income and Track. */
export function figureChanges(from: State, to: State): FigureChange[] {
    const cash = to.players.map((player) => ({
        key: cashKey(player.playerId),
        from: from.getPlayerState(player.playerId).cash,
        to: player.cash
    }))
    const cards = RAILROAD_IDS.flatMap((railroadId) => {
        const before = cardView(from, railroadId)
        const after = cardView(to, railroadId)
        return [
            { key: treasuryKey(railroadId), from: before.treasury, to: after.treasury },
            { key: incomeKey(railroadId), from: before.income, to: after.income },
            { key: trackKey(railroadId), from: before.cubesLeft, to: after.cubesLeft }
        ]
    })
    return [...cash, ...cards].filter((change) => change.from !== change.to)
}

/** A share won at auction: its railroad and its buyer. */
export function awardOf(
    action: GameAction | undefined
): { railroadId: RailroadId; buyerId: string } | undefined {
    if (!isAwardShare(action) || !action.metadata) return undefined
    const { railroadId, buyerId } = action.metadata.sale
    return { railroadId, buyerId }
}

/** A Ranch marker taken: its hex and its taker. A Ranch Decision taking none takes nothing. */
export function ranchTakenOf(
    action: GameAction | undefined
): { hexId: HexId; playerId: string } | undefined {
    if (!isChooseRanch(action) || action.hexId === undefined) return undefined
    return { hexId: action.hexId, playerId: action.playerId }
}

export type Payment = { playerId: string; amount: number }

/** What a railroad going West paid each holder, from its card. */
export function goWestOf(
    action: GameAction | undefined
): { railroadId: RailroadId; payments: Payment[] } | undefined {
    if (!isGoWest(action) || !action.metadata) return undefined
    const payments = action.metadata.payouts
        .filter((payout) => payout.amount > 0)
        .map(({ playerId, amount }) => ({ playerId, amount }))
    return { railroadId: action.metadata.railroadId, payments }
}

/** What General Dividends paid each player in all, shares and ranches, in the order they were paid. */
export function dividendsOf(action: GameAction | undefined): Payment[] {
    if (!isPayGeneralDividends(action) || !action.metadata) return []
    const totals = new Map<string, number>()
    const { payouts, ranchIncome } = action.metadata
    for (const { playerId, amount } of [...payouts, ...ranchIncome]) {
        totals.set(playerId, (totals.get(playerId) ?? 0) + amount)
    }
    return [...totals]
        .filter(([, amount]) => amount > 0)
        .map(([playerId, amount]) => ({ playerId, amount }))
}

/** A count from one figure to another, at most `most` ticks, each with its share of the time. */
export function countSteps(from: number, to: number, most = 12): { value: number; at: number }[] {
    const steps = Math.min(Math.abs(to - from), most)
    return Array.from({ length: steps }, (_, index) => {
        const share = (index + 1) / steps
        return { value: Math.round(from + (to - from) * share), at: share }
    })
}
