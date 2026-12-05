import {
    ActionSpace,
    type AwardResult,
    type BuildAction,
    type BuildRefusal
} from '@tabletop/balkan-railways'

export const ACTION_LABEL: Readonly<Record<ActionSpace, string>> = {
    [ActionSpace.Start]: 'Start',
    [ActionSpace.Expand]: 'Expand',
    [ActionSpace.Merge]: 'Merge',
    [ActionSpace.Purchase]: 'Purchase'
}

export function money(amount: number): string {
    return amount < 0 ? `−$${-amount}` : `$${amount}`
}

function counted(count: number, word: string): string {
    return `${count} ${word}${count === 1 ? '' : 's'}`
}

export function chooseFigures(cash: number, income: number, loans: number): string {
    return `Cash ${money(cash)} · Income ${money(income)} · ${counted(loans, 'loan')}`
}

export type StagedBuildWords = {
    action: BuildAction
    cubes: number
    limit: number
    price: number
    loneApproach: boolean
}

export function buildPrompt({
    action,
    cubes,
    limit,
    price,
    loneApproach
}: StagedBuildWords): string {
    if (cubes === 0) {
        return `${ACTION_LABEL[action]} · choose a ringed hex`
    }
    if (loneApproach) {
        return `${ACTION_LABEL[action]} · 1 cube · ${money(price)}`
    }
    return `${ACTION_LABEL[action]} · ${cubes} of ${limit} cubes · ${money(price)}`
}

export type BuildFigureValues = {
    cash: number
    buildLimit: number
    cubes: number
    price: number
    loansNeeded: number
    incomeGained: number
}

export function buildFigures(values: BuildFigureValues): string {
    if (values.cubes === 0) {
        return `Cash ${money(values.cash)} · Build limit ${values.buildLimit}`
    }
    const parts: string[] = []
    if (values.price > 0) {
        parts.push(`Cash ${money(values.cash)}`)
    }
    if (values.loansNeeded > 0) {
        parts.push(`loans +${values.loansNeeded}`)
    }
    if (values.incomeGained > 0) {
        parts.push(`Income +${money(values.incomeGained)}`)
    }
    return parts.join(' · ')
}

export function buildButton(cubes: number, price: number): string {
    return `Build ${cubes}: ${money(price)}`
}

export const MERGE_NEEDS_TWO = 'Needs two railways'

// What a staged set that cannot be built lacks, as a label, for the refusals a set staged ring by
// ring can reach; none for any other.
export function buildReason(action: BuildAction, refusal: BuildRefusal): string | undefined {
    if (refusal === 'no-new-urban') {
        return action === ActionSpace.Start ? 'Needs two cities' : 'Needs a city'
    }
    if (refusal === 'no-join') {
        return 'Joins nothing'
    }
    return undefined
}

export function purchaseFigures(cash: number): string {
    return `Cash ${money(cash)}`
}

export function cardButton(name: string, value: number): string {
    return `${name} ${money(value)}`
}

// A card's accessible name: its city and value, its holder once bought, and whether it has paid
// or gone void.
export function cardLabel(
    name: string,
    value: number,
    holder: string | undefined,
    status: 'open' | 'held' | 'paid' | 'void'
): string {
    const parts = [cardButton(name, value)]
    if (holder) {
        parts.push(holder)
    }
    if (status === 'paid' || status === 'void') {
        parts.push(status)
    }
    return parts.join(', ')
}

export type PayOffWords = { income: number; interest: number; cash: number; loans: number }

export function payOffFigures({ income, interest, cash, loans }: PayOffWords): string {
    return `Income +${money(income)} · interest ${money(-interest)} · cash ${money(cash)} · ${counted(loans, 'loan')}`
}

export function payOffButton(price: number): string {
    return `Pay off a loan: ${money(price)}`
}

export function routeFigures(picked: number): string {
    return `From Trieste · ${counted(picked, 'railway')} picked`
}

export function routeWholePrompt(railways: number): string {
    return `Orient Express route · ${counted(railways, 'railway')}`
}

export function loanForgivenLine(name: string): string {
    return `${name}: 1 loan forgiven`
}

export function routeGain(name: string, amount: number): string {
    return `${name} +${money(amount)}`
}

export function waitingLine(name: string, step: string): string {
    return `${name} · ${step}`
}

export function winnerLine(names: readonly string[]): string {
    if (names.length === 1) {
        return `${names[0]} wins`
    }
    const listed = `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
    return `${listed} share the win`
}

export const AWARD_LABEL: Readonly<Record<AwardResult['award'], string>> = {
    'most-income': 'Most income',
    'most-cash': 'Most cash',
    'longest-run': 'Longest run',
    'most-towns': 'Most Towns',
    'most-minor-cities': 'Most Minor Cities',
    'most-major-cities': 'Most Major Cities',
    'most-business-interests': 'Most Business Interests'
}

// A player card's middle line, and the phone's status block: figures only.
export function incomeFigure(income: number): string {
    return `Income ${money(income)}`
}

export function loansFigure(loans: number, interest: number): string {
    return `Loans ${loans} · ${money(interest)}`
}

export function cubesFigure(cubes: number): string {
    return `Cubes ${cubes}`
}

// The history's round headings (drawn in capitals) and the line the older rounds fold under.
export function roundHeading(round: number): string {
    return `Round ${round}`
}

export function roundsFolded(first: number, last: number, open: boolean): string {
    const span = first === last ? `Round ${first}` : `Rounds ${first}–${last}`
    return `${span} ${open ? '▾' : '▸'}`
}
