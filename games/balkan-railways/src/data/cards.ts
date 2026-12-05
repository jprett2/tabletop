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
    { id: 'card.ljubljana', hexId: 'hex.3-3', value: 4 },
    { id: 'card.rijeka', hexId: 'hex.4-2', value: 3 },
    { id: 'card.zadar', hexId: 'hex.7-5', value: 3 },
    { id: 'card.split', hexId: 'hex.8-8', value: 3 },
    { id: 'card.banja-luka', hexId: 'hex.5-9', value: 3 },
    { id: 'card.dubrovnik', hexId: 'hex.10-12', value: 3 },
    { id: 'card.sarajevo', hexId: 'hex.7-13', value: 4 },
    { id: 'card.osijek', hexId: 'hex.4-14', value: 3 },
    { id: 'card.novi-sad', hexId: 'hex.4-16', value: 3 },
    { id: 'card.kragujevac', hexId: 'hex.7-19', value: 3 },
    { id: 'card.timisoara', hexId: 'hex.3-21', value: 4 },
    { id: 'card.nis', hexId: 'hex.8-22', value: 3 },
    { id: 'card.skopje', hexId: 'hex.11-21', value: 4 },
    { id: 'card.cluj', hexId: 'hex.1-27', value: 3 },
    { id: 'card.craiova', hexId: 'hex.6-28', value: 3 },
    { id: 'card.plovdiv', hexId: 'hex.11-29', value: 4 },
    { id: 'card.ploesti', hexId: 'hex.5-33', value: 5 },
    { id: 'card.burgas', hexId: 'hex.10-36', value: 3 },
    { id: 'card.varna', hexId: 'hex.9-39', value: 5 }
]
