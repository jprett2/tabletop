import { describe, expect, it } from 'vitest'
import { ActionSpace } from '@tabletop/iberian-railways'
import * as wording from './wording.js'
import {
    AWARD_LABEL,
    BUTTON,
    NOT_COMPLETE,
    PROMPT,
    afterTurn,
    buildLine,
    cardLabel,
    insolventAside,
    payOffButton,
    payOffFigures,
    purchaseLine,
    turnHeading,
    waitingLine,
    winnerLine
} from './wording.js'

describe('the table’s words', () => {
    it('reads a staged build as its figure line, the loans and income only when there are any', () => {
        expect(
            buildLine({ action: ActionSpace.Start, cubes: 2, price: 7, loans: 2, income: 8 })
        ).toBe('Start: Build 2 · $7 · 2 loans · +$8 income')
        expect(
            buildLine({ action: ActionSpace.Expand, cubes: 5, price: 27, loans: 5, income: 9 })
        ).toBe('Expand: Build 5 · $27 · 5 loans · +$9 income')
        expect(
            buildLine({ action: ActionSpace.Merge, cubes: 3, price: 12, loans: 0, income: 1 })
        ).toBe('Merge: Build 3 · $12 · +$1 income')
        expect(
            buildLine({ action: ActionSpace.Start, cubes: 1, price: 3, loans: 1, income: 6 })
        ).toBe('Start: Build 1 · $3 · 1 loan · +$6 income')
        expect(
            buildLine({ action: ActionSpace.Start, cubes: 0, price: 0, loans: 0, income: 0 })
        ).toBe('Start')
    })

    it('reads a picked card and the pay-off step in the approved words', () => {
        expect(purchaseLine({ name: 'Porto', value: 4, loans: 0, income: 4 })).toBe(
            'Purchase: Porto · $4 · +$4 income'
        )
        expect(purchaseLine({ name: 'Lisbon', value: 5, loans: 1, income: 0 })).toBe(
            'Purchase: Lisbon · $5 · 1 loan'
        )
        expect(payOffFigures({ income: 26, interest: 5, cash: 25, loans: 5 })).toBe(
            'Income $26 · interest $5 · cash $25 · 5 loans'
        )
        expect(payOffButton(6)).toBe('Pay off a loan: $6')
        expect(insolventAside(16)).toBe('Insolvent · 16 loans')
    })

    it('names the prompts, buttons and the one greyed label as the contract does', () => {
        expect(PROMPT).toEqual({
            chooseAction: 'Choose an action',
            chooseHex: 'Choose a ringed hex',
            chooseCard: 'Choose a gold-edged card',
            payOff: 'Pay off a loan?'
        })
        expect(BUTTON).toEqual({
            build: 'Build',
            buildNothing: 'Build nothing',
            buy: 'Buy',
            buyNothing: 'Buy nothing',
            keepLoans: 'Keep loans'
        })
        expect(NOT_COMPLETE).toBe('Not complete')
    })

    it('names the winners, the last turn, each award and each turn of the history', () => {
        expect(winnerLine(['Dana'])).toBe('Dana wins')
        expect(winnerLine(['Rhys', 'Imre'])).toBe('Rhys and Imre share the win')
        expect(afterTurn(27)).toBe('After turn 27')
        expect(Object.values(AWARD_LABEL)).toEqual([
            'Most income',
            'Most cash',
            'Longest run',
            'Most towns',
            'Most minor cities',
            'Most major cities',
            'Most Business Interests'
        ])
        expect(turnHeading(13, 'Dana')).toBe('Turn 13 · Dana')
        expect(waitingLine('Rhys', 'choosing an action')).toBe('Rhys is choosing an action')
        expect(cardLabel('Málaga', 3, 'Tovah', 'lost')).toBe('$3 Málaga, Tovah, lost')
    })

    it('says no rule: no word of why, how a figure was reached or a reference', () => {
        const words = JSON.stringify(
            Object.values(wording).filter((value) => typeof value !== 'function')
        )
        const lines = [
            words,
            buildLine({ action: ActionSpace.Expand, cubes: 5, price: 27, loans: 5, income: 9 }),
            purchaseLine({ name: 'Porto', value: 4, loans: 1, income: 4 }),
            payOffFigures({ income: 26, interest: 5, cash: 25, loans: 5 })
        ].join(' ')
        expect(lines).not.toMatch(
            /rules|how to|÷|per loan|per cube|surcharge|interest table|second player|merge bonus|because|must/i
        )
    })
})
