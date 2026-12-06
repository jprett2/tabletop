import type { AuctionParticipant } from '@tabletop/common'
import { ShareAuctionKind } from '@tabletop/texas-pacific'

export type AuctionTerms = { title: string; kind: string }

// The band: the railroad's short name, then the kind of auction and the one share; the T&P's
// opening names itself.
export function auctionTerms(kind: ShareAuctionKind, short: string): AuctionTerms {
    switch (kind) {
        case ShareAuctionKind.Initial:
            return { title: short, kind: 'Initial auction · One share' }
        case ShareAuctionKind.Stock:
            return { title: short, kind: 'Stock · One share' }
        case ShareAuctionKind.Opening:
            return { title: `${short} opens`, kind: 'Opening auction · One share' }
    }
}

export type SeatState =
    | { kind: 'to-bid'; text: string }
    | { kind: 'passed'; text: string }
    | { kind: 'bid'; text: string; amount: number }
    | { kind: 'waiting'; text: string }

// A seat's token: "?" for the seat to bid, "passed", its bid, or nothing yet.
export function seatState(
    seat: AuctionParticipant,
    currentBidderId: string | undefined
): SeatState {
    if (seat.playerId === currentBidderId) {
        return { kind: 'to-bid', text: '?' }
    }
    if (seat.passed) {
        return { kind: 'passed', text: 'passed' }
    }
    if (seat.bid !== undefined) {
        return { kind: 'bid', text: `$${seat.bid}`, amount: seat.bid }
    }
    return { kind: 'waiting', text: '' }
}

export function seatStateLabel(state: SeatState): string {
    switch (state.kind) {
        case 'to-bid':
            return 'to bid'
        case 'passed':
            return 'passed'
        case 'bid':
            return `bid ${state.text}`
        case 'waiting':
            return 'no bid'
    }
}
