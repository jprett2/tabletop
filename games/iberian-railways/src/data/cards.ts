import * as Type from 'typebox'
import type { HexId } from './hexes.js'

// The default lets Value.Create build a schema that holds a card; every action sets its own.
export const CardId = Type.TemplateLiteral([Type.Literal('card.'), Type.String()], {
    default: 'card.'
})
export type CardId = Type.Static<typeof CardId>

// A Business Interest card: one urban hex, and one value that is both its price and the income
// it pays.
export type BusinessInterest = {
    readonly id: CardId
    readonly hexId: HexId
    readonly value: number
}

// Provisional: these cards stand in for the printed cards and will be replaced by them.
export const BUSINESS_INTERESTS: readonly BusinessInterest[] = [
    { id: 'card.a-coruna', hexId: 'hex.2-4', value: 3 },
    { id: 'card.oviedo', hexId: 'hex.2-12', value: 3 },
    { id: 'card.bilbao', hexId: 'hex.2-20', value: 4 },
    { id: 'card.valladolid', hexId: 'hex.5-15', value: 3 },
    { id: 'card.zaragoza', hexId: 'hex.5-25', value: 3 },
    { id: 'card.barcelona', hexId: 'hex.5-35', value: 4 },
    { id: 'card.porto', hexId: 'hex.7-5', value: 4 },
    { id: 'card.valencia', hexId: 'hex.10-26', value: 4 },
    { id: 'card.lisbon', hexId: 'hex.11-3', value: 5 },
    { id: 'card.alicante', hexId: 'hex.12-26', value: 3 },
    { id: 'card.cordoba', hexId: 'hex.13-15', value: 3 },
    { id: 'card.murcia', hexId: 'hex.13-25', value: 3 },
    { id: 'card.sevilla', hexId: 'hex.14-12', value: 4 },
    { id: 'card.granada', hexId: 'hex.14-18', value: 3 },
    { id: 'card.malaga', hexId: 'hex.15-15', value: 3 },
    { id: 'card.cadiz', hexId: 'hex.16-12', value: 3 }
]
