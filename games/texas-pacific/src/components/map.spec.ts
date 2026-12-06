import { describe, expect, it } from 'vitest'
import { HexOrientation, assertExists, flatHexCoordsToCenterPoint } from '@tabletop/common'
import {
    ALBUQUERQUE,
    DALLAS,
    EL_PASO,
    GALVESTON,
    HexKind,
    LITTLE_ROCK,
    MAP_HEXES,
    MAP_ORIENTATION,
    NEW_ORLEANS,
    WICHITA,
    cityValue,
    hexIdAt,
    isMapHex,
    isWestHex,
    mapHex,
    neighboringHexes
} from './map.js'

// The board, as transcribed, for a check against a printed copy:
//
//   City (value)       21   11 worth 2, 10 worth 1; Dallas, Albuquerque and El Paso among them
//   Start city          4   Galveston, Wichita, Little Rock, New Orleans
//   Ranch              22
//   West (gray)         3   between Albuquerque and El Paso
//   Plain              89
//   Total             139
//
// Columns run 0 to 16 west to east and rows 0 to 10 north to south; odd columns sit half a hex
// lower. West hexes: the 3 gray ones plus Albuquerque and El Paso, all in column 0. Worth a
// second look on a printed board, though each read cleanly: the ranch at column 1, row 2 is drawn
// paler than the other 21; the hex at column 9, row 9 between Laredo and Corpus Christi is a full
// hex; Dallas prints a value of 2 like any city.

const EXPECTED_KINDS: Record<HexKind, number> = {
    [HexKind.Plain]: 89,
    [HexKind.City]: 21,
    [HexKind.StartCity]: 4,
    [HexKind.Ranch]: 22,
    [HexKind.West]: 3
}

const VALUE_CITIES: readonly { name: string; col: number; row: number; value: number }[] = [
    { name: 'Albuquerque', col: 0, row: 1, value: 2 },
    { name: 'El Paso', col: 0, row: 5, value: 2 },
    { name: 'Tucumcari', col: 4, row: 1, value: 1 },
    { name: 'Pecos', col: 4, row: 6, value: 1 },
    { name: 'Amarillo', col: 6, row: 1, value: 1 },
    { name: 'Lubbock', col: 6, row: 3, value: 1 },
    { name: 'Sweetwater', col: 7, row: 4, value: 1 },
    { name: 'Laredo', col: 8, row: 10, value: 1 },
    { name: 'Oklahoma City', col: 9, row: 1, value: 2 },
    { name: 'San Antonio', col: 9, row: 8, value: 2 },
    { name: 'Bowie', col: 10, row: 3, value: 1 },
    { name: 'Fort Worth', col: 10, row: 5, value: 2 },
    { name: 'Austin', col: 10, row: 7, value: 1 },
    { name: 'Corpus Christi', col: 10, row: 10, value: 2 },
    { name: 'Dallas', col: 11, row: 4, value: 2 },
    { name: 'McAlester', col: 12, row: 3, value: 1 },
    { name: 'Houston', col: 12, row: 8, value: 2 },
    { name: 'Tulsa', col: 13, row: 1, value: 2 },
    { name: 'Palestine', col: 13, row: 6, value: 1 },
    { name: 'Texarkana', col: 14, row: 4, value: 2 },
    { name: 'Shreveport', col: 15, row: 5, value: 2 }
]

const RANCHES: readonly [col: number, row: number][] = [
    [1, 2],
    [1, 3],
    [2, 5],
    [3, 1],
    [3, 2],
    [3, 4],
    [3, 6],
    [3, 7],
    [5, 0],
    [5, 1],
    [5, 3],
    [5, 4],
    [5, 6],
    [5, 7],
    [7, 2],
    [7, 5],
    [7, 6],
    [7, 8],
    [8, 3],
    [8, 9],
    [9, 4],
    [9, 5]
]

const COLUMN_RUNS: readonly [first: number, last: number][] = [
    [1, 5],
    [0, 5],
    [1, 6],
    [0, 7],
    [1, 7],
    [0, 7],
    [1, 8],
    [0, 9],
    [1, 10],
    [0, 9],
    [1, 10],
    [0, 9],
    [0, 9],
    [0, 8],
    [1, 8],
    [1, 7],
    [2, 8]
]

function slug(name: string): string {
    return name
        .toLowerCase()
        .replace(/[^a-z]+/g, '-')
        .replace(/^-|-$/g, '')
}

function hexAt(col: number, row: number): string {
    const id = hexIdAt(col, row)
    assertExists(id, `No hex at column ${col}, row ${row}`)
    return id
}

// The board's own rule, read from the printed grid: odd columns sit half a hex lower, so an
// even column meets the rows above on either side and an odd column the rows below.
function printedNeighbors(col: number, row: number): string[] {
    const sideRows = col % 2 === 0 ? [row - 1, row] : [row, row + 1]
    const positions = [
        [col, row - 1],
        [col, row + 1],
        ...sideRows.flatMap((sideRow) => [
            [col - 1, sideRow],
            [col + 1, sideRow]
        ])
    ]
    return positions
        .map(([c, r]) => hexIdAt(c, r))
        .filter((id): id is string => id !== undefined)
        .sort()
}

describe('the board (Components)', () => {
    it('has 139 hexes in 17 columns, each with one stable id', () => {
        expect(MAP_HEXES).toHaveLength(139)
        expect(new Set(MAP_HEXES.map((hex) => hex.id)).size).toBe(139)
        expect(new Set(MAP_HEXES.map((hex) => `${hex.col},${hex.row}`)).size).toBe(139)
        expect(new Set(MAP_HEXES.map((hex) => hex.col))).toEqual(
            new Set(Array.from({ length: 17 }, (_, col) => col))
        )
        for (const hex of MAP_HEXES) {
            expect(mapHex(hex.id)).toBe(hex)
            expect(hexIdAt(hex.col, hex.row)).toBe(hex.id)
        }
        expect(isMapHex('atlantis')).toBe(false)
        expect(() => mapHex('atlantis')).toThrow()
    })

    it('runs each column as one unbroken line of hexes, as printed', () => {
        COLUMN_RUNS.forEach(([first, last], col) => {
            const rows = MAP_HEXES.filter((hex) => hex.col === col).map((hex) => hex.row)
            expect(rows).toEqual(
                Array.from({ length: last - first + 1 }, (_, index) => first + index)
            )
        })
    })

    it('has as many hexes of each kind as the printed board', () => {
        const counts = Object.fromEntries(
            Object.values(HexKind).map((kind) => [
                kind,
                MAP_HEXES.filter((hex) => hex.kind === kind).length
            ])
        )
        expect(counts).toEqual(EXPECTED_KINDS)
    })

    it('prints the 21 value cities with their values: 11 worth 2 and 10 worth 1', () => {
        const cities = MAP_HEXES.filter((hex) => hex.kind === HexKind.City)
        expect(cities.map((hex) => hex.name).sort()).toEqual(
            VALUE_CITIES.map((city) => city.name).sort()
        )
        for (const { name, col, row, value } of VALUE_CITIES) {
            const hex = mapHex(slug(name))
            expect(hex).toMatchObject({ name, kind: HexKind.City, col, row, value })
            expect(cityValue(hex.id)).toBe(value)
        }
        expect(cities.filter((hex) => hex.value === 2)).toHaveLength(11)
        expect(cities.filter((hex) => hex.value === 1)).toHaveLength(10)
    })

    it('prints a value on the value cities alone', () => {
        for (const hex of MAP_HEXES.filter((candidate) => candidate.kind !== HexKind.City)) {
            expect(hex.value).toBeUndefined()
            expect(() => cityValue(hex.id)).toThrow()
        }
    })

    it('names each named hex by the slug of its printed name and every other by its position', () => {
        for (const hex of MAP_HEXES) {
            if (hex.name === undefined) {
                const position = `c${String(hex.col).padStart(2, '0')}r${String(hex.row).padStart(2, '0')}`
                expect(hex.id).toBe(position)
            } else {
                expect(hex.id).toBe(slug(hex.name))
            }
        }
        const named = MAP_HEXES.filter((hex) => hex.name !== undefined)
        expect(named.map((hex) => hex.kind).sort()).toEqual(
            MAP_HEXES.filter((hex) => hex.kind === HexKind.City || hex.kind === HexKind.StartCity)
                .map((hex) => hex.kind)
                .sort()
        )
    })

    it('has four start cities: Galveston, Wichita, Little Rock and New Orleans', () => {
        expect(
            MAP_HEXES.filter((hex) => hex.kind === HexKind.StartCity)
                .map((hex) => hex.id)
                .sort()
        ).toEqual([GALVESTON, LITTLE_ROCK, NEW_ORLEANS, WICHITA].sort())
        expect(mapHex(WICHITA)).toMatchObject({ name: 'Wichita', col: 12, row: 0 })
        expect(mapHex(LITTLE_ROCK)).toMatchObject({ name: 'Little Rock', col: 16, row: 2 })
        expect(mapHex(GALVESTON)).toMatchObject({ name: 'Galveston', col: 13, row: 8 })
        expect(mapHex(NEW_ORLEANS)).toMatchObject({ name: 'New Orleans', col: 16, row: 8 })
    })

    it('makes Dallas, where the T&P starts, an ordinary city worth 2, not a start city', () => {
        expect(mapHex(DALLAS)).toMatchObject({
            name: 'Dallas',
            kind: HexKind.City,
            col: 11,
            row: 4,
            value: 2
        })
    })

    it('has 22 ranch hexes where the board prints them, the paler one at column 1, row 2 among them', () => {
        expect(
            MAP_HEXES.filter((hex) => hex.kind === HexKind.Ranch)
                .map((hex) => [hex.col, hex.row])
                .sort()
        ).toEqual([...RANCHES].sort())
    })

    it('puts every West hex in the westernmost column: Albuquerque, El Paso and the 3 gray hexes between', () => {
        const west = MAP_HEXES.filter((hex) => isWestHex(hex.id))
        expect(west.map((hex) => hex.id)).toEqual([
            ALBUQUERQUE,
            hexAt(0, 2),
            hexAt(0, 3),
            hexAt(0, 4),
            EL_PASO
        ])
        expect(west.every((hex) => hex.col === 0)).toBe(true)
        expect(MAP_HEXES.filter((hex) => hex.col === 0)).toEqual(west)
        expect(mapHex(ALBUQUERQUE)).toMatchObject({ kind: HexKind.City, west: true })
        expect(mapHex(EL_PASO)).toMatchObject({ kind: HexKind.City, west: true })
        expect(MAP_HEXES.filter((hex) => hex.west === true)).toHaveLength(2)
    })

    it('makes the hex between Laredo and Corpus Christi a full, ordinary hex', () => {
        expect(mapHex(hexAt(9, 9))).toMatchObject({ kind: HexKind.Plain, col: 9, row: 9 })
        expect(hexIdAt(9, 10)).toBeUndefined()
        expect(neighboringHexes(hexAt(9, 9))).toEqual(
            expect.arrayContaining(['laredo', 'corpus-christi', 'san-antonio'])
        )
    })
})

describe('the hex grid (Components)', () => {
    it('draws flat-topped hexes with the odd columns half a hex lower', () => {
        expect(MAP_ORIENTATION).toBe(HexOrientation.Flat)
        const size = { xRadius: 10, yRadius: 10 }
        const center = (col: number, row: number) =>
            flatHexCoordsToCenterPoint(mapHex(hexAt(col, row)).coords, size)
        const even = center(2, 3)
        const odd = center(3, 3)
        const evenBelow = center(2, 4)
        expect(odd.x).toBeGreaterThan(even.x)
        expect(odd.y).toBeCloseTo((even.y + evenBelow.y) / 2)
        expect(center(4, 3).y).toBeCloseTo(even.y)
    })

    it('gives each hex the neighbours the printed grid shows', () => {
        for (const hex of MAP_HEXES) {
            const neighbors = [...neighboringHexes(hex.id)].sort()
            expect(neighbors).toEqual(printedNeighbors(hex.col, hex.row))
            expect(neighbors.length).toBeLessThanOrEqual(6)
            expect(neighbors).not.toContain(hex.id)
            for (const neighbor of neighbors) {
                expect(neighboringHexes(neighbor)).toContain(hex.id)
            }
        }
        expect([...neighboringHexes(WICHITA)].sort()).toEqual(['c11r00', 'c12r01', 'c13r00'])
    })

    it('connects every hex to every other', () => {
        const reached = new Set([GALVESTON])
        const queue = [GALVESTON]
        for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
            for (const neighbor of neighboringHexes(next)) {
                if (!reached.has(neighbor)) {
                    reached.add(neighbor)
                    queue.push(neighbor)
                }
            }
        }
        expect(reached.size).toBe(MAP_HEXES.length)
    })
})
