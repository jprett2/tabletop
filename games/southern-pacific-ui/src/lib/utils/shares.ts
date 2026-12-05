import { SHARES_PER_RAILROAD, type Payout, type RailroadState } from '@tabletop/southern-pacific'

export type Holding = { playerId: string; shares: number }

// The shares each seat holds, keyed by seat and in seat order; seats with none are left out.
export function holdingsInSeatOrder(
    owners: readonly string[],
    seatOrder: readonly string[]
): Holding[] {
    return seatOrder
        .map((playerId) => ({
            playerId,
            shares: owners.filter((owner) => owner === playerId).length
        }))
        .filter((holding) => holding.shares > 0)
}

// One circle per share: a seat circle for each share held, the President's first, then the other
// holders in seat order; then an open ring for each unsold share.
export type ShareCircles = { holders: string[]; unsold: number }

export function shareCircles(railroad: RailroadState, seatOrder: readonly string[]): ShareCircles {
    const holdings = holdingsInSeatOrder(railroad.owners, seatOrder)
    const president = holdings.filter((holding) => holding.playerId === railroad.presidentId)
    const others = holdings.filter((holding) => holding.playerId !== railroad.presidentId)
    return {
        holders: [...president, ...others].flatMap((holding) =>
            Array.from({ length: holding.shares }, () => holding.playerId)
        ),
        unsold: SHARES_PER_RAILROAD - railroad.owners.length
    }
}

// What a dividend a share pays each holder, and what the treasury keeps once the income is in.
export function dividendPayouts({
    holdings,
    perShare,
    treasury,
    income
}: {
    holdings: readonly Holding[]
    perShare: number
    treasury: number
    income: number
}): { payouts: Payout[]; kept: number } {
    const payouts = holdings.map((holding) => ({
        playerId: holding.playerId,
        amount: holding.shares * perShare
    }))
    const paid = payouts.reduce((sum, payout) => sum + payout.amount, 0)
    return { payouts, kept: treasury + income - paid }
}

// The share line's one accessible name: each holder and their count, then what is left.
export function sharesLabel(shares: ShareCircles, name: (playerId: string) => string): string {
    const counts = [...new Set(shares.holders)].map(
        (playerId) =>
            `${name(playerId)} ${shares.holders.filter((holder) => holder === playerId).length}`
    )
    const left = shares.unsold > 0 ? `${shares.unsold} left` : 'all sold'
    return `Shares: ${[...counts, left].join(', ')}`
}
