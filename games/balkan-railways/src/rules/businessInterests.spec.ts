import { describe, expect, it } from 'vitest'
import type { BusinessInterest } from '../data/cards.js'
import { FIXTURE_CARDS, FIXTURE_MAP, FX, trackOf } from '../testing/fixtureMap.js'
import { cardsVoided, purchaseRefusal, type Buyer } from './businessInterests.js'

const dana: Buyer = { playerId: 'dana', cash: 0, loans: 0 }

function refusal(
    track = trackOf(),
    cards = {},
    buyer: Buyer = dana,
    cardId: BusinessInterest['id'] = 'card.brena',
    interests: readonly BusinessInterest[] = FIXTURE_CARDS
) {
    return purchaseRefusal(FIXTURE_MAP, track, cards, buyer, cardId, interests)
}

describe('buying a Business Interest (rules-interpretations.md, Business Interests)', () => {
    it('sells an open card whose hex has room for the buyer', () => {
        expect(refusal()).toBeUndefined()
        expect(refusal(trackOf([FX.brena, 'rhys']))).toBeUndefined()
    })

    it('sells a card for a hex already full when the buyer is one of its railways', () => {
        expect(refusal(trackOf([FX.brena, 'rhys'], [FX.brena, 'dana']))).toBeUndefined()
    })

    it('refuses an insolvent buyer: insolvent', () => {
        expect(refusal(trackOf(), {}, { ...dana, loans: 16 })).toBe('insolvent')
    })

    it('refuses a card the game does not have: unknown-card', () => {
        expect(refusal(trackOf(), {}, dana, 'card.nowhere')).toBe('unknown-card')
    })

    it('refuses a card already bought: card-bought', () => {
        expect(refusal(trackOf(), { 'card.brena': { playerId: 'rhys', faceUp: true } })).toBe(
            'card-bought'
        )
    })

    it('refuses a card whose hex is full without the buyer: hex-full', () => {
        expect(refusal(trackOf([FX.brena, 'rhys'], [FX.brena, 'ann']))).toBe('hex-full')
    })

    it('refuses a card whose price would need a 17th loan: over-loan-limit', () => {
        const dearCard: BusinessInterest = { id: 'card.dear', hexId: FX.corvo, value: 6 }
        expect(refusal(trackOf(), {}, { ...dana, loans: 15 }, dearCard.id, [dearCard])).toBe(
            'over-loan-limit'
        )
        expect(
            refusal(trackOf(), {}, { ...dana, loans: 15, cash: 1 }, dearCard.id, [dearCard])
        ).toBeUndefined()
    })
})

describe('a card whose hex fills (rules-interpretations.md, Business Interests)', () => {
    it('can never pay once its hex is full without its holder', () => {
        const cards = { 'card.brena': { playerId: 'ann', faceUp: true } }
        const full = trackOf([FX.brena, 'rhys'], [FX.brena, 'dana'])
        expect(cardsVoided(FIXTURE_MAP, full, cards, FIXTURE_CARDS)).toEqual([FIXTURE_CARDS[1]])
    })

    it('may still pay while its hex has room, or once its holder is there', () => {
        const cards = { 'card.brena': { playerId: 'ann', faceUp: true } }
        expect(cardsVoided(FIXTURE_MAP, trackOf([FX.brena, 'rhys']), cards, FIXTURE_CARDS)).toEqual(
            []
        )
        const withHolder = trackOf([FX.brena, 'rhys'], [FX.brena, 'ann'])
        expect(cardsVoided(FIXTURE_MAP, withHolder, cards, FIXTURE_CARDS)).toEqual([])
    })
})
