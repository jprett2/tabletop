// The whole-dollar amounts a stepper offers: a bid, a price, a dividend a share.
export type AmountRange = { lowest: number; highest: number }

export function withinRange(amount: number, range: AmountRange): boolean {
    return Number.isInteger(amount) && amount >= range.lowest && amount <= range.highest
}

export function stepAmount(amount: number, step: number, range: AmountRange): number {
    return Math.min(range.highest, Math.max(range.lowest, amount + step))
}

// A counter names a new price, so it starts next to the price on the table.
export function counterStart(price: number, range: AmountRange): number {
    return price < range.highest ? price + 1 : Math.max(range.lowest, price - 1)
}
