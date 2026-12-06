import { describe, expect, it } from 'vitest'
import { BUSINESS_INTERESTS, type CardId } from '@tabletop/iberian-railways'
import { cardStatus, cardViews } from './businessInterests.js'

const porto = BUSINESS_INTERESTS.find((card) => card.id === 'card.porto') ?? BUSINESS_INTERESTS[0]
const cardId: CardId = porto.id

describe('a Business Interest card', () => {
    it('is open while nobody holds it, and held while its holder keeps it face up', () => {
        expect(cardStatus(undefined, porto.hexId, [])).toBe('open')
        expect(cardStatus({ playerId: 'dana', faceUp: true }, porto.hexId, [])).toBe('held')
    })

    it('is paid once face down with its holder’s cube in its city', () => {
        const track = [{ hexId: porto.hexId, playerId: 'dana', order: 1 }]
        expect(cardStatus({ playerId: 'dana', faceUp: false }, porto.hexId, track)).toBe('paid')
    })

    it('is lost once face down without its holder’s cube, whoever else is there', () => {
        const track = [{ hexId: porto.hexId, playerId: 'rhys', order: 1 }]
        expect(cardStatus({ playerId: 'dana', faceUp: false }, porto.hexId, track)).toBe('lost')
    })
})

describe('the cards panel', () => {
    it('lists all 16 cards by value, highest first, then by city, each with its city, value and kind', () => {
        const views = cardViews({ track: [], cards: {} })
        expect(views).toHaveLength(16)
        expect(views[0]).toMatchObject({ name: 'Lisbon', value: 5, kind: 'lisbon' })
        const values = views.map((view) => view.value)
        expect(values).toEqual(values.toSorted((a, b) => b - a))
        for (const value of [4, 3]) {
            const names = views.filter((view) => view.value === value).map((view) => view.name)
            expect(names).toEqual(names.toSorted((a, b) => a.localeCompare(b)))
        }
        const first = views.find((view) => view.cardId === cardId)
        expect(first).toMatchObject({
            name: 'Porto',
            value: 4,
            kind: 'major-city',
            holder: undefined,
            status: 'open'
        })
    })

    it('shows each card’s holder and whether it is held, paid or lost', () => {
        const views = cardViews({
            track: [{ hexId: porto.hexId, playerId: 'ann', order: 1 }],
            cards: { [cardId]: { playerId: 'ann', faceUp: false } }
        })
        expect(views.find((view) => view.cardId === cardId)).toMatchObject({
            holder: 'ann',
            status: 'paid'
        })
    })
})
