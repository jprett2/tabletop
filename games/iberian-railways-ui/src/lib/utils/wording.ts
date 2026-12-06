import { ActionSpace, type AwardResult, type BuildAction } from '@tabletop/iberian-railways'

// Every word the table shows: prompts, short labels and the figures of the current choice. None
// says how a figure was reached or why a choice is closed.

export const ACTION_LABEL: Readonly<Record<ActionSpace, string>> = {
    [ActionSpace.Start]: 'Start',
    [ActionSpace.Expand]: 'Expand',
    [ActionSpace.Merge]: 'Merge',
    [ActionSpace.Purchase]: 'Purchase'
}

export const PROMPT = {
    chooseAction: 'Choose an action',
    chooseHex: 'Choose a ringed hex',
    chooseCard: 'Choose a gold-edged card',
    payOff: 'Pay off a loan?'
} as const

export const BUTTON = {
    build: 'Build',
    buildNothing: 'Build nothing',
    buy: 'Buy',
    buyNothing: 'Buy nothing',
    keepLoans: 'Keep loans'
} as const

// The greyed Build button's one label while the staged set cannot be built.
export const NOT_COMPLETE = 'Not complete'

export function money(amount: number): string {
    return amount < 0 ? `−$${-amount}` : `$${amount}`
}

export function counted(count: number, word: string): string {
    return `${count} ${word}${count === 1 ? '' : 's'}`
}

export type BuildLineValues = {
    action: BuildAction
    cubes: number
    price: number
    loans: number
    income: number
}

// The staged build's figure line: "Start: Build 2 · $7 · 2 loans · +$8 income", the loans and
// income only when there are any; the action's name alone with nothing staged.
export function buildLine({ action, cubes, price, loans, income }: BuildLineValues): string {
    if (cubes === 0) {
        return ACTION_LABEL[action]
    }
    const parts = [`${ACTION_LABEL[action]}: Build ${cubes}`, money(price)]
    if (loans > 0) {
        parts.push(counted(loans, 'loan'))
    }
    if (income > 0) {
        parts.push(`+${money(income)} income`)
    }
    return parts.join(' · ')
}

export type PurchaseLineValues = { name: string; value: number; loans: number; income: number }

// The picked card's figure line: "Purchase: Porto · $4 · +$4 income".
export function purchaseLine({ name, value, loans, income }: PurchaseLineValues): string {
    const parts = [`Purchase: ${name}`, money(value)]
    if (loans > 0) {
        parts.push(counted(loans, 'loan'))
    }
    if (income > 0) {
        parts.push(`+${money(income)} income`)
    }
    return parts.join(' · ')
}

export type PayOffWords = { income: number; interest: number; cash: number; loans: number }

// The pay-off step's aside: the turn's income and interest and the money held now.
export function payOffFigures({ income, interest, cash, loans }: PayOffWords): string {
    return `Income ${money(income)} · interest ${money(interest)} · cash ${money(cash)} · ${counted(loans, 'loan')}`
}

export function payOffButton(price: number): string {
    return `Pay off a loan: ${money(price)}`
}

export function insolventAside(loans: number): string {
    return `Insolvent · ${counted(loans, 'loan')}`
}

// A phone's card button and a card's accessible name: its value and city.
export function cardButton(name: string, value: number): string {
    return `${money(value)} ${name}`
}

export type CardWordStatus = 'open' | 'held' | 'paid' | 'lost'

// A card's accessible name: its value and city, its holder once bought, and whether it has paid
// or is lost.
export function cardLabel(
    name: string,
    value: number,
    holder: string | undefined,
    status: CardWordStatus
): string {
    const parts = [cardButton(name, value)]
    if (holder) {
        parts.push(holder)
    }
    if (status === 'paid' || status === 'lost') {
        parts.push(status)
    }
    return parts.join(', ')
}

// The waiting view's last line: who is being waited on, and their decision.
export function waitingLine(name: string, step: string): string {
    return `${name} is ${step}`
}

export function winnerLine(names: readonly string[]): string {
    if (names.length === 1) {
        return `${names[0]} wins`
    }
    const listed = `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
    return `${listed} share the win`
}

export function afterTurn(turn: number): string {
    return `After turn ${turn}`
}

export function turnLabel(turn: number): string {
    return `Turn ${turn}`
}

export const FINAL = 'Final'

export const AWARD_LABEL: Readonly<Record<AwardResult['award'], string>> = {
    'most-income': 'Most income',
    'most-cash': 'Most cash',
    'longest-run': 'Longest run',
    'most-towns': 'Most towns',
    'most-minor-cities': 'Most minor cities',
    'most-major-cities': 'Most major cities',
    'most-business-interests': 'Most Business Interests'
}

export const NOBODY = 'Nobody'
export const OUT = 'Out'

export function victoryPoints(points: number): string {
    return `${points} VP`
}

// The history's turn headings (drawn in capitals): the turn of the table and the seat.
export function turnHeading(turn: number, name: string | undefined): string {
    return name ? `Turn ${turn} · ${name}` : `Turn ${turn}`
}

export const PANEL = {
    actions: 'Actions',
    buildLimit: 'Build limit',
    businessInterests: 'Business Interests',
    limitShort: 'Limit'
} as const

export const PLAYER_FIGURE = {
    loans: 'Loans',
    interest: 'Interest',
    income: 'Income',
    cubes: 'Cubes',
    last: 'Last',
    cards: 'Cards',
    toAct: 'to act',
    insolvent: 'INSOLVENT',
    out: 'OUT'
} as const
