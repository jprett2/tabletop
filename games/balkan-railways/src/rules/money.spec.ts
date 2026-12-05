import { describe, expect, it } from 'vitest'
import {
    canPayOff,
    interestPayment,
    isRemoved,
    loansAfterForgiving,
    loansNeeded,
    paymentLoans
} from './money.js'

describe('loans needed to pay (rules-interpretations.md, Loans are taken as needed)', () => {
    it.each([
        [0, 3, 1],
        [0, 12, 3],
        [4, 12, 2],
        [12, 12, 0],
        [20, 12, 0],
        [0, 0, 0]
    ])(
        'with $%i cash, a $%i payment takes %i $5 loans, the fewest that cover it',
        (cash, price, loans) => {
            expect(loansNeeded(cash, price)).toBe(loans)
        }
    )

    it('takes two loans for a $7 payment from $0', () => {
        expect(paymentLoans(0, 3, 7)).toBe(2)
    })

    it('refuses a payment that needs a 17th loan (rules-interpretations.md, The loan ceiling)', () => {
        expect(paymentLoans(0, 15, 5)).toBe(1)
        expect(paymentLoans(0, 15, 6)).toBeUndefined()
        expect(paymentLoans(0, 16, 1)).toBeUndefined()
        expect(paymentLoans(1, 16, 1)).toBe(0)
    })
})

describe('paying interest (rules-interpretations.md, Interest)', () => {
    it('pays the interest due on the loans held from cash', () => {
        expect(interestPayment(10, 6)).toEqual({ interest: 7, loansTaken: 0, paid: 7, unpaid: 0 })
    })

    it('charges nothing with no loans', () => {
        expect(interestPayment(0, 0)).toEqual({ interest: 0, loansTaken: 0, paid: 0, unpaid: 0 })
    })

    it('raises the interest with each loan taken to pay it: at 6 loans with $3, a 7th loan pays $8', () => {
        expect(interestPayment(3, 6)).toEqual({ interest: 8, loansTaken: 1, paid: 8, unpaid: 0 })
    })

    it('takes as many loans as the rising interest needs: at 6 loans with $0, two loans pay $9', () => {
        expect(interestPayment(0, 6)).toEqual({ interest: 9, loansTaken: 2, paid: 9, unpaid: 0 })
    })

    it('borrows up to 16 loans even when that cannot cover the interest, then pays all they have (rules-interpretations.md, The loan ceiling)', () => {
        expect(interestPayment(0, 14)).toEqual({
            interest: 25,
            loansTaken: 2,
            paid: 10,
            unpaid: 15
        })
        expect(interestPayment(4, 16)).toEqual({ interest: 25, loansTaken: 0, paid: 4, unpaid: 21 })
    })
})

describe('paying off a loan (rules-interpretations.md, Paying off)', () => {
    it('is offered with a loan and $6', () => {
        expect(canPayOff({ cash: 6, loans: 1, paidOffThisTurn: false })).toBe(true)
    })

    it('is not offered without a loan, with less than $6, or a second time in a turn', () => {
        expect(canPayOff({ cash: 6, loans: 0, paidOffThisTurn: false })).toBe(false)
        expect(canPayOff({ cash: 5, loans: 3, paidOffThisTurn: false })).toBe(false)
        expect(canPayOff({ cash: 12, loans: 3, paidOffThisTurn: true })).toBe(false)
    })

    it('lets an insolvent player with $6 recover from 16 loans to 15', () => {
        expect(canPayOff({ cash: 6, loans: 16, paidOffThisTurn: false })).toBe(true)
        expect(isRemoved({ loans: 15, income: 0 })).toBe(false)
    })
})

describe('removal (rules-interpretations.md, Removal)', () => {
    it('removes a player at 16 loans with income below $26', () => {
        expect(isRemoved({ loans: 16, income: 25 })).toBe(true)
    })

    it('keeps a player at 16 loans with income of $26, or with fewer loans', () => {
        expect(isRemoved({ loans: 16, income: 26 })).toBe(false)
        expect(isRemoved({ loans: 15, income: 0 })).toBe(false)
    })
})

describe('a forgiven loan (rules-interpretations.md, Orient Express)', () => {
    it('lowers the loans by one with no payment', () => {
        expect(loansAfterForgiving(3)).toBe(2)
    })

    it('does nothing with no loans', () => {
        expect(loansAfterForgiving(0)).toBe(0)
    })
})
