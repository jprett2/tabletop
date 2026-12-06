import { describe, expect, it } from 'vitest'
import { RailroadId, ShareAuctionKind } from '@tabletop/texas-pacific'
import { auctionTerms, seatState, seatStateLabel } from './auction.js'
import { certificateOf } from './certificate.js'

describe('the auction band', () => {
    it('names the railroad, the kind of auction and the one share; the T&P’s opening names itself', () => {
        expect(auctionTerms(ShareAuctionKind.Initial, 'GHH')).toEqual({
            title: 'GHH',
            kind: 'Initial auction · One share'
        })
        expect(auctionTerms(ShareAuctionKind.Stock, 'KATY')).toEqual({
            title: 'KATY',
            kind: 'Stock · One share'
        })
        expect(auctionTerms(ShareAuctionKind.Opening, 'T&P')).toEqual({
            title: 'T&P opens',
            kind: 'Opening auction · One share'
        })
    })
})

describe('a seat’s token', () => {
    it('reads "?" for the seat to bid, "passed", its bid, or nothing yet', () => {
        expect(seatState({ playerId: 'tovah', passed: false }, 'tovah')).toEqual({
            kind: 'to-bid',
            text: '?'
        })
        expect(seatState({ playerId: 'ann', passed: true }, 'tovah').text).toBe('passed')
        expect(seatState({ playerId: 'rhys', bid: 8, passed: false }, 'tovah').text).toBe('$8')
        expect(seatState({ playerId: 'dana', passed: false }, 'tovah').text).toBe('')
    })

    it('is named by its state', () => {
        expect(seatStateLabel(seatState({ playerId: 'tovah', passed: false }, 'tovah'))).toBe(
            'to bid'
        )
        expect(seatStateLabel(seatState({ playerId: 'rhys', bid: 8, passed: false }, 'x'))).toBe(
            'bid $8'
        )
    })
})

describe('the share certificate', () => {
    it('carries each company’s real founding year, and no price', () => {
        expect(
            [RailroadId.GHH, RailroadId.KATY, RailroadId.MP, RailroadId.SP, RailroadId.TP].map(
                (id) => certificateOf(id).year
            )
        ).toEqual([1853, 1870, 1872, 1865, 1871])
        for (const id of [RailroadId.GHH, RailroadId.TP]) {
            const certificate = certificateOf(id)
            expect(`${certificate.name} ${certificate.kind}`).not.toMatch(/\$/)
        }
    })

    it('runs the GH&H’s long name onto the line under the arc', () => {
        expect(certificateOf(RailroadId.GHH)).toMatchObject({
            name: 'GALVESTON, HOUSTON',
            kind: '& Henderson Rail Road Company'
        })
        expect(certificateOf(RailroadId.SP).light).toBe(true)
    })
})
