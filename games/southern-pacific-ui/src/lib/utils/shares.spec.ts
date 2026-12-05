import { describe, expect, it } from 'vitest'
import { RailroadId } from '@tabletop/southern-pacific'
import { dividendPayouts, holdingsInSeatOrder, shareCircles } from './shares.js'

const SEATS = ['dana', 'rhys', 'ann', 'tovah']

describe('holdings', () => {
    it('counts each seat’s shares, keyed by seat and in seat order, leaving out seats with none', () => {
        expect(holdingsInSeatOrder(['tovah', 'ann', 'dana', 'tovah', 'ann'], SEATS)).toEqual([
            { playerId: 'dana', shares: 1 },
            { playerId: 'ann', shares: 2 },
            { playerId: 'tovah', shares: 2 }
        ])
    })
})

describe('share circles', () => {
    it('puts the President’s shares first, then the other holders in seat order, then the unsold ones', () => {
        const railroad = {
            id: RailroadId.MKT,
            treasury: 24,
            owners: ['ann', 'tovah', 'dana', 'tovah', 'ann'],
            presidentId: 'tovah'
        }
        expect(shareCircles(railroad, SEATS)).toEqual({
            holders: ['tovah', 'tovah', 'dana', 'ann', 'ann'],
            unsold: 0
        })
    })

    it('leaves every circle open before the railroad’s initial auction', () => {
        const railroad = { id: RailroadId.GHH, treasury: 0, owners: [] }
        expect(shareCircles(railroad, SEATS)).toEqual({ holders: [], unsold: 5 })
    })
})

describe('dividend payouts', () => {
    it('pays each holder the amount a share for every share, in seat order, and keeps the rest', () => {
        const holdings = holdingsInSeatOrder(['tovah', 'dana', 'ann', 'tovah', 'ann'], SEATS)
        expect(dividendPayouts({ holdings, perShare: 4, treasury: 9, income: 23 })).toEqual({
            payouts: [
                { playerId: 'dana', amount: 4 },
                { playerId: 'ann', amount: 8 },
                { playerId: 'tovah', amount: 8 }
            ],
            kept: 12
        })
    })

    it('keeps the whole of treasury and income when nothing is paid', () => {
        const holdings = holdingsInSeatOrder(['rhys'], SEATS)
        expect(dividendPayouts({ holdings, perShare: 0, treasury: 3, income: 5 })).toEqual({
            payouts: [{ playerId: 'rhys', amount: 0 }],
            kept: 8
        })
    })
})
