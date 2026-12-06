import { describe, expect, it } from 'vitest'
import { ActionSpace } from './actionSpaces.js'
import { RULE_TABLES } from './ruleTables.js'

describe('the rule tables', () => {
    it.each([
        [1, 3],
        [2, 7],
        [3, 12],
        [4, 18],
        [5, 25],
        [6, 33],
        [7, 42],
        [8, 52]
    ])('prices a build of %i cubes at $%i (building track, cost by count)', (count, price) => {
        expect(RULE_TABLES.buildPrices[count - 1]).toBe(price)
    })

    it('prices no build of more than eight cubes, the highest build limit', () => {
        expect(RULE_TABLES.buildPrices).toHaveLength(RULE_TABLES.buildLimit.maximum)
    })

    it('adds $1 for each new cube in a hex that already holds a cube (building track, cost)', () => {
        expect(RULE_TABLES.occupiedSurcharge).toBe(1)
    })

    it.each([
        [0, 0],
        [6, 7],
        [7, 8],
        [15, 19],
        [16, 25]
    ])('charges interest at %i loans of $%i (loans and interest)', (loans, interest) => {
        expect(RULE_TABLES.interestByLoans[loans]).toBe(interest)
    })

    it('lists interest for 0 to 16 loans, rising with every loan', () => {
        const table = RULE_TABLES.interestByLoans
        expect(table).toEqual([0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 12, 13, 14, 16, 17, 19, 25])
        expect(table).toHaveLength(RULE_TABLES.maxLoans + 1)
        expect(table.every((interest, loans) => loans === 0 || interest > table[loans - 1])).toBe(
            true
        )
    })

    it('lends $5 a loan, pays one off for $6, and stops at 16 loans', () => {
        expect(RULE_TABLES.loanAmount).toBe(5)
        expect(RULE_TABLES.payOffPrice).toBe(6)
        expect(RULE_TABLES.maxLoans).toBe(16)
    })

    it('removes an insolvent player whose income is under $26', () => {
        expect(RULE_TABLES.removalIncomeFloor).toBe(26)
    })

    it('starts the build limit at 3 and stops it at 8', () => {
        expect(RULE_TABLES.buildLimit).toEqual({ start: 3, maximum: 8 })
    })

    it('gives each player 31 cubes, one on the Loans track and one on the Income track (rules-interpretations.md, Cubes)', () => {
        expect(RULE_TABLES.cubesPerPlayer).toBe(31)
        expect(RULE_TABLES.loanTrackCubes).toBe(1)
        expect(RULE_TABLES.startingIncomeMarkers).toBe(1)
        expect(RULE_TABLES.incomeMarkerThresholds).toEqual([20, 40, 60])
    })

    it('puts every locomotive on Expand at setup', () => {
        expect(RULE_TABLES.startingActionSpace).toBe(ActionSpace.Expand)
    })

    it('makes a Start reach two urban hexes, an Expand one, and a Merge join two railways', () => {
        expect(RULE_TABLES.startUrbanHexes).toBe(2)
        expect(RULE_TABLES.expandUrbanHexes).toBe(1)
        expect(RULE_TABLES.mergeRailways).toBe(2)
    })

    it('pays $1 for a merge', () => {
        expect(RULE_TABLES.mergeBonus).toBe(1)
    })

    it('scores the seven awards, 2 VP for cash and 1 for each other, cash less $20 a loan', () => {
        expect(RULE_TABLES.awards).toEqual([
            { id: 'most-income', victoryPoints: 1 },
            { id: 'most-cash', victoryPoints: 2 },
            { id: 'longest-run', victoryPoints: 1 },
            { id: 'most-towns', victoryPoints: 1 },
            { id: 'most-minor-cities', victoryPoints: 1 },
            { id: 'most-major-cities', victoryPoints: 1 },
            { id: 'most-business-interests', victoryPoints: 1 }
        ])
        expect(RULE_TABLES.cashAwardLoanPenalty).toBe(20)
    })
})
