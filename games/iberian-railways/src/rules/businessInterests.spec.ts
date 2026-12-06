import { describe, expect, it } from 'vitest'
import type { BusinessInterest } from '../data/cards.js'
import { FIXTURE_CARDS, FIXTURE_MAP, FX, trackOf } from '../testing/fixtureMap.js'
import { cardClosedTo, cardsVoided, purchaseRefusal, type Buyer } from './businessInterests.js'

const dana: Buyer = { playerId: 'dana', cash: 0, loans: 0 }

function refusal(
    cards = {},
    buyer: Buyer = dana,
    cardId: BusinessInterest['id'] = 'card.brena',
    interests: readonly BusinessInterest[] = FIXTURE_CARDS
) {
    return purchaseRefusal(cards, buyer, cardId, interests)
}

describe('buying a Business Interest (rules-interpretations.md, Buying a Business Interest)', () => {
    it('sells an open card nobody holds', () => {
        expect(refusal()).toBeUndefined()
    })

    it('refuses an insolvent buyer: insolvent', () => {
        expect(refusal({}, { ...dana, loans: 16 })).toBe('insolvent')
    })

    it('refuses a card the game does not have: unknown-card', () => {
        expect(refusal({}, dana, 'card.nowhere')).toBe('unknown-card')
    })

    it('refuses a card already bought: card-bought', () => {
        expect(refusal({ 'card.brena': { playerId: 'rhys', faceUp: true } })).toBe('card-bought')
    })

    it('refuses a card whose price would need a 17th loan: over-loan-limit', () => {
        const dearCard: BusinessInterest = { id: 'card.dear', hexId: FX.corvo, value: 6 }
        expect(refusal({}, { ...dana, loans: 15 }, dearCard.id, [dearCard])).toBe('over-loan-limit')
        expect(
            refusal({}, { ...dana, loans: 15, cash: 1 }, dearCard.id, [dearCard])
        ).toBeUndefined()
    })
})

describe('a card closed to a player (rules-interpretations.md, Buying a Business Interest)', () => {
    const brenaCard = FIXTURE_CARDS[1]

    it('is open while its hex has room, or holds the player’s cube', () => {
        expect(cardClosedTo(FIXTURE_MAP, trackOf([FX.brena, 'rhys']), brenaCard, 'dana')).toBe(
            false
        )
        expect(
            cardClosedTo(
                FIXTURE_MAP,
                trackOf([FX.brena, 'rhys'], [FX.brena, 'dana']),
                brenaCard,
                'dana'
            )
        ).toBe(false)
    })

    it('is closed once its hex is full without the player', () => {
        const full = trackOf([FX.brena, 'rhys'], [FX.brena, 'ann'])
        expect(cardClosedTo(FIXTURE_MAP, full, brenaCard, 'dana')).toBe(true)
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
