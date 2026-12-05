import { describe, expect, it } from 'vitest'
import { ActionSpace, type BuildAction } from '@tabletop/balkan-railways'
import {
    buildButton,
    buildFigures,
    buildPrompt,
    buildReason,
    cardButton,
    cardLabel,
    roundHeading,
    roundsFolded,
    chooseFigures,
    loanForgivenLine,
    payOffButton,
    payOffFigures,
    routeFigures,
    routeGain,
    routeWholePrompt,
    waitingLine,
    winnerLine
} from './wording.js'

describe('the action box’s words', () => {
    it('reads a choice of action with the player’s money', () => {
        expect(chooseFigures(10, 13, 4)).toBe('Cash $10 · Income $13 · 4 loans')
        expect(chooseFigures(0, 0, 1)).toBe('Cash $0 · Income $0 · 1 loan')
    })

    it('reads a build with nothing staged, cubes staged, and a lone Approach cube', () => {
        const expand: { action: BuildAction; limit: number; loneApproach: boolean } = {
            action: ActionSpace.Expand,
            limit: 7,
            loneApproach: false
        }
        expect(buildPrompt({ ...expand, action: ActionSpace.Start, cubes: 0, price: 0 })).toBe(
            'Start · choose a ringed hex'
        )
        expect(buildPrompt({ ...expand, cubes: 2, price: 7 })).toBe('Expand · 2 of 7 cubes · $7')
        expect(
            buildPrompt({
                action: ActionSpace.Start,
                cubes: 1,
                limit: 8,
                price: 0,
                loneApproach: true
            })
        ).toBe('Start · 1 cube · $0')
    })

    it('reads a build’s figures: cash and build limit, loans when the total passes cash, income gained', () => {
        const base = {
            cash: 14,
            buildLimit: 8,
            cubes: 0,
            price: 0,
            loansNeeded: 0,
            incomeGained: 0
        }
        expect(buildFigures(base)).toBe('Cash $14 · Build limit 8')
        expect(buildFigures({ ...base, cash: 6, cubes: 2, price: 7, loansNeeded: 1 })).toBe(
            'Cash $6 · loans +1'
        )
        expect(buildFigures({ ...base, cubes: 1, incomeGained: 7 })).toBe('Income +$7')
        expect(buildButton(2, 7)).toBe('Build 2: $7')
        expect(buildButton(1, 0)).toBe('Build 1: $0')
    })

    it('labels a staged set that cannot be built, and names no other refusal', () => {
        expect(buildReason(ActionSpace.Start, 'no-new-urban')).toBe('Needs two cities')
        expect(buildReason(ActionSpace.Expand, 'no-new-urban')).toBe('Needs a city')
        expect(buildReason(ActionSpace.Merge, 'no-join')).toBe('Joins nothing')
        expect(buildReason(ActionSpace.Expand, 'over-loan-limit')).toBeUndefined()
    })

    it('reads a purchase card, the pay-off step and the route', () => {
        expect(cardButton('Ljubljana', 4)).toBe('Ljubljana $4')
        expect(payOffFigures({ income: 32, interest: 3, cash: 72, loans: 3 })).toBe(
            'Income +$32 · interest −$3 · cash $72 · 3 loans'
        )
        expect(payOffButton(6)).toBe('Pay off a loan: $6')
        expect(routeFigures(3)).toBe('From Trieste · 3 railways picked')
        expect(routeWholePrompt(5)).toBe('Orient Express route · 5 railways')
        expect(loanForgivenLine('Rhys')).toBe('Rhys: 1 loan forgiven')
        expect(routeGain('Rhys', 10)).toBe('Rhys +$10')
    })

    it('names the seat to act and the winners', () => {
        expect(waitingLine('Rhys', 'Choose an action')).toBe('Rhys · Choose an action')
        expect(winnerLine(['Dana'])).toBe('Dana wins')
        expect(winnerLine(['Dana', 'Imre'])).toBe('Dana and Imre share the win')
    })
})

describe('the cards panel’s words', () => {
    it('names a card by its city and value, then its holder, then paid or void', () => {
        expect(cardLabel('Rijeka', 3, undefined, 'open')).toBe('Rijeka $3')
        expect(cardLabel('Rijeka', 3, 'Dana', 'held')).toBe('Rijeka $3, Dana')
        expect(cardLabel('Split', 3, 'Dana', 'paid')).toBe('Split $3, Dana, paid')
        expect(cardLabel('Craiova', 3, 'Ann', 'void')).toBe('Craiova $3, Ann, void')
    })
})

describe('the history’s words', () => {
    it('heads each round and folds the older ones under one line', () => {
        expect(roundHeading(7)).toBe('Round 7')
        expect(roundsFolded(1, 4, false)).toBe('Rounds 1–4 ▸')
        expect(roundsFolded(1, 4, true)).toBe('Rounds 1–4 ▾')
        expect(roundsFolded(1, 1, false)).toBe('Round 1 ▸')
    })
})
