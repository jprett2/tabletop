import { describe, expect, it } from 'vitest'
import { assertExists } from '@tabletop/common'
import {
    ALBUQUERQUE,
    DALLAS,
    GALVESTON,
    HexKind,
    LITTLE_ROCK,
    MAP_HEXES,
    NEW_ORLEANS,
    OKLAHOMA_CITY,
    WICHITA,
    hexIdAt
} from '../components/map.js'
import { RAILROAD_IDS, RailroadId } from '../components/railroads.js'
import { Table } from '../testing/table.js'
import { dividendPerShare } from './economy.js'
import { cubesLeft, hexIncome, holdsWestHex, occupants, railroadIncome } from './network.js'

function hexAt(col: number, row: number): string {
    const id = hexIdAt(col, row)
    assertExists(id, `No hex at column ${col}, row ${row}`)
    return id
}

const RANCH = hexAt(9, 4)
const PLAIN = hexAt(12, 1)
const GRAY_WEST = hexAt(0, 3)

describe('railroad income (Track Decision; rulings: income from track)', () => {
    it('starts at each railroad’s start income, and at nothing for the closed T&P', () => {
        const state = new Table(4).hydrated
        expect(
            [RailroadId.GHH, RailroadId.KATY, RailroadId.MP, RailroadId.SP].map((id) =>
                railroadIncome(state, id)
            )
        ).toEqual([3, 4, 5, 6])
        expect(railroadIncome(state, RailroadId.TP)).toBe(0)
    })

    it('rises by 2 when the Katy enters Oklahoma City', () => {
        const state = new Table(4).hydrated
        state.railroad(RailroadId.KATY).track.push(OKLAHOMA_CITY)
        expect(railroadIncome(state, RailroadId.KATY)).toBe(6)
    })

    it('rises by 1 for a ranch hex, whether or not its Ranch marker is still there', () => {
        const state = new Table(4).hydrated
        expect(state.ranchesOnMap).toContain(RANCH)
        state.railroad(RailroadId.KATY).track.push(RANCH)
        expect(railroadIncome(state, RailroadId.KATY)).toBe(5)
        state.ranchesOnMap = state.ranchesOnMap.filter((hexId) => hexId !== RANCH)
        expect(railroadIncome(state, RailroadId.KATY)).toBe(5)
    })

    it('gains nothing for a plain or gray West hex, and a West city its printed value', () => {
        expect(hexIncome(PLAIN)).toBe(0)
        expect(hexIncome(GRAY_WEST)).toBe(0)
        expect(hexIncome(ALBUQUERQUE)).toBe(2)
    })

    it('opens the T&P at $2, Dallas’s value', () => {
        const state = new Table(4).hydrated
        state.railroad(RailroadId.TP).track.push(DALLAS)
        expect(railroadIncome(state, RailroadId.TP)).toBe(2)
    })

    it('counts a hex for every railroad there', () => {
        const state = new Table(4).hydrated
        state.railroad(RailroadId.KATY).track.push(DALLAS)
        state.railroad(RailroadId.TP).track.push(DALLAS)
        expect(railroadIncome(state, RailroadId.KATY)).toBe(6)
        expect(railroadIncome(state, RailroadId.TP)).toBe(2)
    })

    it('pays each start city’s start income to its own railroad: $3, $4, $5 and $6', () => {
        expect([GALVESTON, WICHITA, LITTLE_ROCK, NEW_ORLEANS].map((id) => hexIncome(id))).toEqual([
            3, 4, 5, 6
        ])
    })

    it('pays 1 for every ranch hex, nothing for plain and gray hexes', () => {
        for (const hex of MAP_HEXES) {
            if (hex.kind === HexKind.Ranch) expect(hexIncome(hex.id)).toBe(1)
            if (hex.kind === HexKind.Plain || hex.kind === HexKind.West) {
                expect(hexIncome(hex.id)).toBe(0)
            }
        }
    })
})

describe('the income track (rulings: income has no cap)', () => {
    it('puts no cap on a railroad’s income: it runs past the 40 the track prints, and its dividends follow', () => {
        const table = new Table(4)
        const earning = MAP_HEXES.filter(
            (hex) => hex.kind === HexKind.City || hex.kind === HexKind.Ranch
        ).map((hex) => hex.id)
        table.edit((state) => {
            const sp = state.railroad(RailroadId.SP)
            sp.track.push(...earning)
            sp.shares = { [table.seat(0)]: 1 }
        })
        const state = table.hydrated
        const income = railroadIncome(state, RailroadId.SP)
        expect(income).toBe(earning.reduce((sum, hexId) => sum + hexIncome(hexId), 6))
        expect(income).toBe(60)
        expect(dividendPerShare(state, RailroadId.SP)).toBe(60)
    })
})

describe('occupants (Track Decision)', () => {
    it('lists every railroad with a cube in the hex', () => {
        const state = new Table(4).hydrated
        expect(occupants(state, WICHITA)).toEqual([RailroadId.KATY])
        expect(occupants(state, DALLAS)).toEqual([])
        state.railroad(RailroadId.KATY).track.push(DALLAS)
        state.railroad(RailroadId.TP).track.push(DALLAS)
        expect(occupants(state, DALLAS)).toEqual([RailroadId.KATY, RailroadId.TP])
    })
})

describe('cubes left (rulings: buildable track)', () => {
    it('are the buildable track less what has been built: the start cube is never built', () => {
        const state = new Table(4).hydrated
        expect(RAILROAD_IDS.map((id) => cubesLeft(state.railroad(id)))).toEqual([
            12, 16, 18, 20, 14
        ])
        state.railroad(RailroadId.KATY).track.push(OKLAHOMA_CITY, RANCH)
        expect(cubesLeft(state.railroad(RailroadId.KATY))).toBe(14)
        state.railroad(RailroadId.TP).track.push(DALLAS)
        expect(cubesLeft(state.railroad(RailroadId.TP))).toBe(14)
    })

    it('are none once the railroad has gone West', () => {
        const state = new Table(4).hydrated
        state.railroad(RailroadId.SP).wentWest = true
        expect(cubesLeft(state.railroad(RailroadId.SP))).toBe(0)
    })
})

describe('West hexes held (Go West)', () => {
    it('are any of Albuquerque, El Paso and the gray hexes between', () => {
        const state = new Table(4).hydrated
        expect(holdsWestHex(state, RailroadId.SP)).toBe(false)
        state.railroad(RailroadId.SP).track.push(hexAt(1, 3))
        expect(holdsWestHex(state, RailroadId.SP)).toBe(false)
        state.railroad(RailroadId.SP).track.push(GRAY_WEST)
        expect(holdsWestHex(state, RailroadId.SP)).toBe(true)
        state.railroad(RailroadId.MP).track.push(ALBUQUERQUE)
        expect(holdsWestHex(state, RailroadId.MP)).toBe(true)
    })
})
