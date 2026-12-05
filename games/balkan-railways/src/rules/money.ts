import { RULE_TABLES } from '../data/ruleTables.js'

export type InterestPayment = {
    // Due at the loans held once the loans to pay it are taken.
    interest: number
    loansTaken: number
    paid: number
    unpaid: number
}

export type PayOffHolder = {
    readonly cash: number
    readonly loans: number
    readonly paidOffThisTurn: boolean
}

export type RemovalHolder = {
    readonly loans: number
    readonly income: number
}

// The fewest loans whose money, with the cash in hand, covers the payment.
export function loansNeeded(cash: number, payment: number): number {
    return Math.max(0, Math.ceil((payment - cash) / RULE_TABLES.loanAmount))
}

// The loans a payment takes, or undefined if it would take the player past the most loans.
export function paymentLoans(cash: number, loans: number, payment: number): number | undefined {
    const needed = loansNeeded(cash, payment)
    return loans + needed > RULE_TABLES.maxLoans ? undefined : needed
}

// Each loan taken raises the interest due before it is paid, so the player takes the fewest
// loans that cover the interest at the new count. At the most loans, a player who still cannot
// pay pays all they have.
export function interestPayment(cash: number, loans: number): InterestPayment {
    for (let loansTaken = 0; loans + loansTaken <= RULE_TABLES.maxLoans; loansTaken++) {
        const interest = RULE_TABLES.interestByLoans[loans + loansTaken]
        const money = cash + loansTaken * RULE_TABLES.loanAmount
        if (money >= interest) {
            return { interest, loansTaken, paid: interest, unpaid: 0 }
        }
    }
    const loansTaken = RULE_TABLES.maxLoans - loans
    const interest = RULE_TABLES.interestByLoans[RULE_TABLES.maxLoans]
    const paid = cash + loansTaken * RULE_TABLES.loanAmount
    return { interest, loansTaken, paid, unpaid: interest - paid }
}

// One loan a turn, paid from cash.
export function canPayOff({ cash, loans, paidOffThisTurn }: PayOffHolder): boolean {
    return !paidOffThisTurn && loans > 0 && cash >= RULE_TABLES.payOffPrice
}

// At the end of their turn, a player at the most loans whose income is below the floor is out.
export function isRemoved({ loans, income }: RemovalHolder): boolean {
    return loans >= RULE_TABLES.maxLoans && income < RULE_TABLES.removalIncomeFloor
}

export function loansAfterForgiving(loans: number): number {
    return Math.max(0, loans - RULE_TABLES.orientExpress.loansForgiven)
}
