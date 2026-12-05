import { describe, expect, it } from 'vitest'
import { AuctionType, PassableBidding } from '@tabletop/common'
import { RailroadId } from '../maps/types.js'
import { startHydratedGame } from '../testing/games.js'
import { AuctionKind } from './auction.js'
import type { HydratedSpGameState } from './gameState.js'
import type { RailroadState } from './railroadState.js'
import {
    addShareholder,
    allSharesHeld,
    maximumDividendPerShare,
    sharesHeld,
    unsoldShares
} from './shares.js'
import {
    mayPass,
    openShareAuction,
    smallestBid,
    withdrawUnableBidders
} from './shareAuctionRules.js'

function railroad(owners: string[], presidentId?: string, treasury = 0): RailroadState {
    return { id: RailroadId.MKT, treasury, owners, ...(presidentId ? { presidentId } : {}) }
}

function seats(state: HydratedSpGameState): string[] {
    return state.turnManager.turnOrder
}

describe('shares held and unsold', () => {
    it('counts each player’s shares and the railroad’s unsold shares out of five', () => {
        const mkt = railroad(['dana', 'rhys', 'dana'], 'dana')
        expect(sharesHeld(mkt, 'dana')).toBe(2)
        expect(sharesHeld(mkt, 'rhys')).toBe(1)
        expect(sharesHeld(mkt, 'ann')).toBe(0)
        expect(unsoldShares(mkt)).toBe(2)
        expect(unsoldShares(railroad([]))).toBe(5)
    })
})

describe('presidency (rules interpretations: presidency)', () => {
    it('goes to the buyer of a railroad’s first share, the President’s share', () => {
        const mkt = railroad([])
        expect(addShareholder(mkt, 'dana')).toBe(true)
        expect(mkt.presidentId).toBe('dana')
        expect(mkt.owners).toEqual(['dana'])
    })

    it('moves to a buyer who now holds strictly more shares than the President, the President’s share counting as one (Offer Stock example)', () => {
        const mkt = railroad(['tovah', 'rhys'], 'tovah')
        expect(addShareholder(mkt, 'rhys')).toBe(true)
        expect(mkt.presidentId).toBe('rhys')
        expect(sharesHeld(mkt, 'rhys')).toBe(2)
        expect(sharesHeld(mkt, 'tovah')).toBe(1)
    })

    it('stays with the President on a tie', () => {
        const mkt = railroad(['tovah', 'tovah', 'rhys'], 'tovah')
        expect(addShareholder(mkt, 'rhys')).toBe(false)
        expect(mkt.presidentId).toBe('tovah')
    })

    it('stays with the President when the buyer still holds fewer shares', () => {
        const mkt = railroad(['tovah', 'tovah'], 'tovah')
        expect(addShareholder(mkt, 'rhys')).toBe(false)
        expect(mkt.presidentId).toBe('tovah')
    })

    it('stays with the President when the President buys', () => {
        const mkt = railroad(['tovah', 'rhys', 'rhys'], 'tovah')
        expect(addShareholder(mkt, 'tovah')).toBe(false)
        expect(mkt.presidentId).toBe('tovah')
    })
})

describe('the dividend (rules interpretations: who is paid and the dividend amount)', () => {
    it('is at most the treasury divided by the shares players hold, rounded down (Pay Dividends example: $13 over three shares is $4)', () => {
        expect(maximumDividendPerShare(13, 3)).toBe(4)
        expect(maximumDividendPerShare(15, 3)).toBe(5)
        expect(maximumDividendPerShare(2, 3)).toBe(0)
    })

    it('ignores unsold shares: the state divides the treasury after income by player-held shares only', () => {
        const state = startHydratedGame(4)
        const [dana, rhys] = seats(state)
        Object.assign(state.railroad(RailroadId.SP), {
            treasury: 7,
            owners: [dana, dana, rhys],
            presidentId: dana
        })
        expect(state.income(RailroadId.SP)).toBe(3)
        expect(state.maximumDividendPerShare(RailroadId.SP)).toBe(3)
    })
})

describe('bidding (rules interpretations: bidding)', () => {
    it('opens at $0 with the opener first and the seats clockwise from the opener', () => {
        const state = startHydratedGame(4)
        const [dana, rhys, ann, tovah] = seats(state)
        openShareAuction(state, {
            kind: AuctionKind.InitialAuction,
            railroadId: RailroadId.SP,
            openerId: ann
        })
        expect(state.auction?.bidding.auctioneerId).toBe(ann)
        expect(state.auction?.bidding.participants.map((entry) => entry.playerId)).toEqual([
            ann,
            tovah,
            dana,
            rhys
        ])
        expect(smallestBid(state)).toBe(0)
    })

    it('needs each bid to beat the last by at least $1', () => {
        const state = startHydratedGame(4)
        const [dana, rhys, ann] = seats(state)
        state.auction = {
            kind: AuctionKind.OfferStock,
            railroadId: RailroadId.SP,
            bidding: PassableBidding.open('SP-1', [dana, rhys, ann], dana, 7)
        }
        expect(smallestBid(state)).toBe(8)
    })

    it('passes out a player who cannot afford the next bid, never the high bidder', () => {
        const state = startHydratedGame(4)
        const [dana, rhys, ann, tovah] = seats(state)
        state.getPlayerState(rhys).cash = 3
        state.getPlayerState(dana).cash = 2
        state.auction = {
            kind: AuctionKind.OfferStock,
            railroadId: RailroadId.SP,
            bidding: PassableBidding.open('SP-1', [dana, rhys, ann, tovah], dana, 2)
        }
        expect(withdrawUnableBidders(state)).toEqual([])
        state.getPlayerState(rhys).cash = 2
        expect(withdrawUnableBidders(state)).toEqual([rhys])
        expect(state.bidding().remainingPlayerIds).toEqual([dana, ann, tovah])
    })
})

describe('the opener must open (rules interpretations: the opener must open)', () => {
    it('refuses the opener a pass before the first bid of an initial auction or Offer Stock', () => {
        for (const kind of [AuctionKind.InitialAuction, AuctionKind.OfferStock] as const) {
            const state = startHydratedGame(4)
            const [dana] = seats(state)
            openShareAuction(state, { kind, railroadId: RailroadId.SP, openerId: dana })
            expect(mayPass(state)).toBe(false)
        }
    })

    it('allows passing once the opening bid, $0 included, is made', () => {
        const state = startHydratedGame(4)
        const [dana, rhys] = seats(state)
        state.auction = {
            kind: AuctionKind.InitialAuction,
            railroadId: RailroadId.SP,
            bidding: PassableBidding.open('SP-1', seats(state), dana, 0)
        }
        expect(state.bidding().currentBidderId).toBe(rhys)
        expect(mayPass(state)).toBe(true)
    })

    it('allows passing in a Bull Market auction before any bid', () => {
        const state = startHydratedGame(4)
        const [dana, rhys] = seats(state)
        state.auction = {
            kind: AuctionKind.BullMarket,
            railroadId: RailroadId.SP,
            bidding: {
                id: 'SP-1',
                type: AuctionType.OnceAround,
                auctioneerId: dana,
                participants: [
                    { playerId: rhys, passed: false },
                    { playerId: dana, passed: false }
                ]
            }
        }
        expect(mayPass(state)).toBe(true)
    })
})

describe('the end of the game (rules interpretations: end conditions)', () => {
    it('is not due at setup', () => {
        expect(startHydratedGame(4).endConditionMet()).toBe(false)
    })

    it('is due once all thirty shares are held by players, and not with one unsold', () => {
        const state = startHydratedGame(3)
        const [dana] = seats(state)
        for (const entry of state.railroads) {
            Object.assign(entry, { owners: [dana, dana, dana, dana, dana], presidentId: dana })
        }
        expect(allSharesHeld(state.railroads)).toBe(true)
        expect(state.endConditionMet()).toBe(true)
        state.railroad(RailroadId.GHH).owners.pop()
        expect(allSharesHeld(state.railroads)).toBe(false)
        expect(state.endConditionMet()).toBe(false)
    })

    it('is due once a railroad has placed all fifteen track cubes, and not once it sells one back', () => {
        const state = startHydratedGame(3)
        const ownLinks = state.map.links.slice(0, 15).map((entry) => ({
            linkId: entry.id,
            railroadId: RailroadId.SLSF
        }))
        state.links = ownLinks
        expect(state.cubesLeft(RailroadId.SLSF)).toBe(0)
        expect(state.endConditionMet()).toBe(true)
        state.links = ownLinks.map((entry, index) =>
            index === 0 ? { ...entry, railroadId: RailroadId.TP } : entry
        )
        expect(state.endConditionMet()).toBe(false)
    })
})
