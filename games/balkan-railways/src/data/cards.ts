import * as Type from 'typebox'
import type { HexId } from './hexes.js'

export const CardId = Type.TemplateLiteral([Type.Literal('card.'), Type.String()])
export type CardId = Type.Static<typeof CardId>

// A Business Interest card: one urban hex, and one value that is both its price and the income
// it pays.
export type BusinessInterest = {
    readonly id: CardId
    readonly hexId: HexId
    readonly value: number
}
