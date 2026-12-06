import { describe, expect, it } from 'vitest'
import { ActionSpace } from '../data/actionSpaces.js'
import { FIXTURE_CARDS, FIXTURE_MAP, FX, trackOf } from '../testing/fixtureMap.js'
import { buildIncome, incomeAfterRaise, incomeGained } from './income.js'

const { Start, Expand, Merge } = ActionSpace

describe('income from urban hexes (rules-interpretations.md, Income)', () => {
    it.each([
        ['a Town', FX.alba, 2, 1],
        ['a Minor City', FX.brena, 3, 2],
        ['a Major City', FX.corvo, 4, 3]
    ])(
        'pays the first railway into %s its first figure and the second its second',
        (_kind, hexId, first, second) => {
            const empty = trackOf()
            expect(buildIncome(FIXTURE_MAP, empty, {}, 'dana', Expand, [hexId]).hexes).toEqual([
                { hexId, amount: first }
            ])
            const occupied = trackOf([hexId, 'rhys'])
            expect(buildIncome(FIXTURE_MAP, occupied, {}, 'dana', Expand, [hexId]).hexes).toEqual([
                { hexId, amount: second }
            ])
        }
    )

    it('pays only the urban hexes of a build, each once', () => {
        const income = buildIncome(FIXTURE_MAP, trackOf(), {}, 'dana', Start, [
            FX.alba,
            FX.plainAlbaBrena,
            FX.brena
        ])
        expect(income.hexes).toEqual([
            { hexId: FX.alba, amount: 2 },
            { hexId: FX.brena, amount: 3 }
        ])
        expect(incomeGained(income)).toBe(5)
    })
})

describe('the merge bonus (rules-interpretations.md, Merge)', () => {
    it('adds $1 once to a Merge of three railways, on top of any new urban hexes', () => {
        const track = trackOf([FX.alba, 'dana'], [FX.dravo, 'dana'], [FX.plainSouth, 'dana'])
        const income = buildIncome(FIXTURE_MAP, track, {}, 'dana', Merge, [FX.plainAlbaFara])
        expect(income.mergeBonus).toBe(1)
        expect(incomeGained(income)).toBe(1)
    })

    it('adds nothing to a Start or an Expand', () => {
        expect(buildIncome(FIXTURE_MAP, trackOf(), {}, 'dana', Start, [FX.alba]).mergeBonus).toBe(0)
        expect(buildIncome(FIXTURE_MAP, trackOf(), {}, 'dana', Expand, [FX.alba]).mergeBonus).toBe(
            0
        )
    })
})

describe('a Business Interest paying on entry (rules-interpretations.md, Business Interests)', () => {
    it('pays the value of a face-up card the builder holds when they first enter its hex', () => {
        const cards = { 'card.alba': { playerId: 'dana', faceUp: true } }
        const income = buildIncome(
            FIXTURE_MAP,
            trackOf(),
            cards,
            'dana',
            Expand,
            [FX.alba],
            FIXTURE_CARDS
        )
        expect(income.cards).toEqual([{ cardId: 'card.alba', amount: 4 }])
        expect(incomeGained(income)).toBe(6)
    })

    it('pays nothing for a card face down, held by another player, or in a hex not entered', () => {
        const cards = {
            'card.alba': { playerId: 'dana', faceUp: false },
            'card.brena': { playerId: 'rhys', faceUp: true },
            'card.corvo': { playerId: 'dana', faceUp: true }
        }
        const income = buildIncome(
            FIXTURE_MAP,
            trackOf(),
            cards,
            'dana',
            Start,
            [FX.alba, FX.plainAlbaBrena, FX.brena],
            FIXTURE_CARDS
        )
        expect(income.cards).toEqual([])
    })
})

describe('income markers (rules-interpretations.md, Cubes)', () => {
    it('takes a supply cube as a marker when income first passes $20', () => {
        expect(incomeAfterRaise({ income: 20, incomeMarkers: 1 }, 5, 1)).toEqual({
            income: 21,
            incomeMarkers: 2,
            gained: 1,
            markersTaken: 1
        })
    })

    it('takes no marker up to $20, and none again once past it', () => {
        expect(incomeAfterRaise({ income: 15, incomeMarkers: 1 }, 5, 5)).toEqual({
            income: 20,
            incomeMarkers: 1,
            gained: 5,
            markersTaken: 0
        })
        expect(incomeAfterRaise({ income: 21, incomeMarkers: 2 }, 5, 4)).toEqual({
            income: 25,
            incomeMarkers: 2,
            gained: 4,
            markersTaken: 0
        })
    })

    it('takes one marker for each of $20, $40 and $60 that one rise passes', () => {
        expect(incomeAfterRaise({ income: 19, incomeMarkers: 1 }, 5, 42)).toEqual({
            income: 61,
            incomeMarkers: 4,
            gained: 42,
            markersTaken: 3
        })
    })

    it('keeps income at $20 when no supply cube is left to mark it', () => {
        expect(incomeAfterRaise({ income: 18, incomeMarkers: 1 }, 0, 7)).toEqual({
            income: 20,
            incomeMarkers: 1,
            gained: 2,
            markersTaken: 0
        })
        expect(incomeAfterRaise({ income: 20, incomeMarkers: 1 }, 0, 3)).toEqual({
            income: 20,
            incomeMarkers: 1,
            gained: 0,
            markersTaken: 0
        })
    })

    it('takes a fifth marker when income rises from $79 to $81, past a further $20 beyond $60', () => {
        expect(incomeAfterRaise({ income: 79, incomeMarkers: 4 }, 5, 2)).toEqual({
            income: 81,
            incomeMarkers: 5,
            gained: 2,
            markersTaken: 1
        })
    })

    it('keeps income at $80 when it would pass $80 with no supply cube left', () => {
        expect(incomeAfterRaise({ income: 79, incomeMarkers: 4 }, 0, 2)).toEqual({
            income: 80,
            incomeMarkers: 4,
            gained: 1,
            markersTaken: 0
        })
    })

    it('stops at the cap the supply reaches: one cube left takes income past $20 but not $40', () => {
        expect(incomeAfterRaise({ income: 18, incomeMarkers: 1 }, 1, 30)).toEqual({
            income: 40,
            incomeMarkers: 2,
            gained: 22,
            markersTaken: 1
        })
    })
})
