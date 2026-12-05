import { describe, expect, it } from 'vitest'
import { BUSINESS_INTERESTS, hexCoordinates, type CardId } from '@tabletop/balkan-railways'
import { cardStatus, cardViews } from './businessInterests.js'

const [ljubljana] = BUSINESS_INTERESTS
const cardId: CardId = ljubljana.id

describe('a Business Interest card', () => {
    it('is open while nobody holds it, and held while its holder keeps it face up', () => {
        expect(cardStatus(undefined, ljubljana.hexId, [])).toBe('open')
        expect(cardStatus({ playerId: 'dana', faceUp: true }, ljubljana.hexId, [])).toBe('held')
    })

    it('is paid once face down with its holder’s cube in its city', () => {
        const track = [{ hexId: ljubljana.hexId, playerId: 'dana', order: 1 }]
        expect(cardStatus({ playerId: 'dana', faceUp: false }, ljubljana.hexId, track)).toBe('paid')
    })

    it('is void once face down without its holder’s cube, whoever else is there', () => {
        const track = [{ hexId: ljubljana.hexId, playerId: 'rhys', order: 1 }]
        expect(cardStatus({ playerId: 'dana', faceUp: false }, ljubljana.hexId, track)).toBe('void')
    })
})

describe('the cards panel', () => {
    it('lists all 19 cards west to east by their city, each with its city, value and kind', () => {
        const views = cardViews({ track: [], cards: {} })
        expect(views).toHaveLength(19)
        const columns = views.map((view) => hexCoordinates(view.hexId).dcol)
        expect(columns).toEqual(columns.toSorted((a, b) => a - b))
        const first = views.find((view) => view.cardId === cardId)
        expect(first).toMatchObject({
            name: 'Ljubljana',
            value: 4,
            kind: 'major-city',
            holder: undefined,
            status: 'open'
        })
    })

    it('shows each card’s holder and whether it is held, paid or void', () => {
        const views = cardViews({
            track: [{ hexId: ljubljana.hexId, playerId: 'ann', order: 1 }],
            cards: { [cardId]: { playerId: 'ann', faceUp: false } }
        })
        expect(views.find((view) => view.cardId === cardId)).toMatchObject({
            holder: 'ann',
            status: 'paid'
        })
    })
})
