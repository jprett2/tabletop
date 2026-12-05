import type { GameAction } from '@tabletop/common'
import {
    AuctionKind,
    RAILROAD_ORDER,
    isAwardBullMarketCard,
    isAwardShare,
    isPassBid,
    isPayDividends,
    isPlaceBid,
    type RailroadId
} from '@tabletop/southern-pacific'
import type { State } from './motion.svelte.js'

// What each state change shows, read from the step's states and the action's own record: the
// session views the table draws, never the DOM.

export type BuiltLink = { linkId: string; railroadId: RailroadId }
export type SoldLink = { linkId: string; sellerId: RailroadId; buyerId: RailroadId }

function owners(state: State): Map<string, RailroadId> {
    return new Map(state.links.map((built) => [built.linkId, built.railroadId]))
}

/**
 * The links a step changes: a cube built on a free link, a link sold from one railroad to
 * another, and a cube taken off (an Undo).
 */
export function linkChanges(
    from: State,
    to: State
): { built: BuiltLink[]; sold: SoldLink[]; taken: BuiltLink[] } {
    const before = owners(from)
    const after = owners(to)
    const built: BuiltLink[] = []
    const sold: SoldLink[] = []
    for (const [linkId, railroadId] of after) {
        const held = before.get(linkId)
        if (held === undefined) built.push({ linkId, railroadId })
        else if (held !== railroadId) sold.push({ linkId, sellerId: held, buyerId: railroadId })
    }
    const taken = [...before]
        .filter(([linkId]) => !after.has(linkId))
        .map(([linkId, railroadId]) => ({ linkId, railroadId }))
    return { built, sold, taken }
}

/** What a city pays each railroad reaching it: 0 for a city nobody reaches. */
export function cityValueIn(state: State, cityId: string): number {
    return state.cityIncome(cityId)
}

/** The cities whose value a step changes, so their discs flip to the new figure. */
export function valueChanges(
    from: State,
    to: State
): { cityId: string; from: number; to: number }[] {
    return to.map.cities.flatMap((city) => {
        const before = cityValueIn(from, city.id)
        const after = cityValueIn(to, city.id)
        return before === after ? [] : [{ cityId: city.id, from: before, to: after }]
    })
}

/** The railroads whose income a step changes, in Railroad Order. */
export function incomeCounts(
    from: State,
    to: State
): { railroadId: RailroadId; from: number; to: number }[] {
    return RAILROAD_ORDER.flatMap((railroadId) => {
        const before = from.income(railroadId)
        const after = to.income(railroadId)
        return before === after ? [] : [{ railroadId, from: before, to: after }]
    })
}

/** A share won at auction: its buyer, its railroad, and whether it was the President's share. */
export function shareWonOf(
    action: GameAction | undefined
): { playerId: string; railroadId: RailroadId; president: boolean } | undefined {
    if (!isAwardShare(action) || !action.metadata) return undefined
    const { sale } = action.metadata
    return {
        playerId: sale.buyerId,
        railroadId: sale.railroadId,
        president: sale.kind === AuctionKind.InitialAuction
    }
}

/** The railroads whose President a step changes, in Railroad Order. */
export function presidentChanges(
    from: State,
    to: State
): { railroadId: RailroadId; from: string | undefined; to: string }[] {
    return RAILROAD_ORDER.flatMap((railroadId) => {
        const before = from.railroad(railroadId).presidentId
        const after = to.railroad(railroadId).presidentId
        return after === undefined || before === after
            ? []
            : [{ railroadId, from: before, to: after }]
    })
}

/** A bid placed: who bid, and how much. */
export function bidOf(
    action: GameAction | undefined
): { playerId: string; amount: number } | undefined {
    return isPlaceBid(action) ? { playerId: action.playerId, amount: action.amount } : undefined
}

/** A seat that passed in an auction. */
export function passOf(action: GameAction | undefined): string | undefined {
    return isPassBid(action) ? action.playerId : undefined
}

/** A dividend paid: the railroad, and each holder paid something, in the order paid. */
export function dividendsOf(
    action: GameAction | undefined
): { railroadId: RailroadId; payouts: { playerId: string; amount: number }[] } | undefined {
    if (!isPayDividends(action) || !action.metadata) return undefined
    const payouts = action.metadata.payouts.filter((payout) => payout.amount > 0)
    return payouts.length > 0 ? { railroadId: action.railroadId, payouts } : undefined
}

/** The Bull Market card passing: its new holder, and the seat that held it, if any. */
export function bullCardOf(
    action: GameAction | undefined
): { holderId: string; formerHolderId: string | undefined } | undefined {
    if (!isAwardBullMarketCard(action) || !action.metadata) return undefined
    const { holderId, formerHolderId } = action.metadata
    return holderId === formerHolderId ? undefined : { holderId, formerHolderId }
}

/**
 * The figures a count shows on its way from one value to another, with when each shows as a
 * share of the count's time: one step a dollar, at most `most` steps.
 */
export function countSteps(from: number, to: number, most = 12): { value: number; at: number }[] {
    const steps = Math.min(Math.abs(to - from), most)
    return Array.from({ length: steps }, (_, index) => {
        const share = (index + 1) / steps
        return { value: Math.round(from + (to - from) * share), at: share }
    })
}
