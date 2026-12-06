import {
    FlatNeighborOffsets,
    HexOrientation,
    addAxial,
    assertExists,
    type AxialCoordinates
} from '@tabletop/common'

export type HexId = string

export enum HexKind {
    Plain = 'Plain',
    City = 'City',
    StartCity = 'StartCity',
    Ranch = 'Ranch',
    West = 'West'
}

// `col` and `row` place the hex in the printed grid: columns west to east, rows north to south.
// `west` marks the two West cities; the gray West hexes are a kind of their own.
export type MapHex = {
    id: HexId
    kind: HexKind
    name?: string
    col: number
    row: number
    coords: AxialCoordinates
    value?: number
    west?: true
}

export const MAP_ORIENTATION = HexOrientation.Flat

export const GALVESTON = 'galveston'
export const WICHITA = 'wichita'
export const LITTLE_ROCK = 'little-rock'
export const NEW_ORLEANS = 'new-orleans'
export const DALLAS = 'dallas'
export const OKLAHOMA_CITY = 'oklahoma-city'
export const ALBUQUERQUE = 'albuquerque'
export const EL_PASO = 'el-paso'

type NamedHex = Pick<MapHex, 'kind' | 'value' | 'west'> & { name: string }

function city(name: string, value: number): NamedHex {
    return { name, kind: HexKind.City, value }
}

function westCity(name: string, value: number): NamedHex {
    return { ...city(name, value), west: true }
}

function startCity(name: string): NamedHex {
    return { name, kind: HexKind.StartCity }
}

const NAMED_HEXES: Record<HexId, NamedHex> = {
    [ALBUQUERQUE]: westCity('Albuquerque', 2),
    [EL_PASO]: westCity('El Paso', 2),
    tucumcari: city('Tucumcari', 1),
    pecos: city('Pecos', 1),
    amarillo: city('Amarillo', 1),
    lubbock: city('Lubbock', 1),
    sweetwater: city('Sweetwater', 1),
    laredo: city('Laredo', 1),
    [OKLAHOMA_CITY]: city('Oklahoma City', 2),
    'san-antonio': city('San Antonio', 2),
    bowie: city('Bowie', 1),
    'fort-worth': city('Fort Worth', 2),
    austin: city('Austin', 1),
    'corpus-christi': city('Corpus Christi', 2),
    [DALLAS]: city('Dallas', 2),
    mcalester: city('McAlester', 1),
    houston: city('Houston', 2),
    tulsa: city('Tulsa', 2),
    palestine: city('Palestine', 1),
    texarkana: city('Texarkana', 2),
    shreveport: city('Shreveport', 2),
    [WICHITA]: startCity('Wichita'),
    [LITTLE_ROCK]: startCity('Little Rock'),
    [GALVESTON]: startCity('Galveston'),
    [NEW_ORLEANS]: startCity('New Orleans')
}

// Read from the printed board, one string per column from west to east: the column's first
// row, then one token per hex going south. A token is a kind letter (p plain, r ranch, w gray
// West hex) or `=` and the id of a named hex.
const PRINTED_COLUMNS: readonly string[] = [
    '1: =albuquerque w w w =el-paso',
    '0: p p r r p p',
    '1: p p p p r p',
    '0: p r r p r p r r',
    '1: =tucumcari p p p p =pecos p',
    '0: r r p r r p r r',
    '1: =amarillo p =lubbock p p p p p',
    '0: p p r p =sweetwater r r p r p',
    '1: p p r p p p p p r =laredo',
    '0: p =oklahoma-city p p r r p p =san-antonio p',
    '1: p p =bowie p =fort-worth p =austin p p =corpus-christi',
    '0: p p p p =dallas p p p p p',
    '0: =wichita p p =mcalester p p p p =houston p',
    '0: p =tulsa p p p p =palestine p =galveston',
    '1: p p p =texarkana p p p p',
    '1: p p p p =shreveport p p',
    '2: =little-rock p p p p p =new-orleans'
]

const KIND_LETTERS: Record<string, HexKind> = {
    p: HexKind.Plain,
    r: HexKind.Ranch,
    w: HexKind.West
}

// Odd columns sit half a hex lower than even ones.
export function printedHex(col: number, row: number): AxialCoordinates {
    return { q: col, r: row - (col - (col % 2)) / 2 }
}

function positionId(col: number, row: number): HexId {
    return `c${String(col).padStart(2, '0')}r${String(row).padStart(2, '0')}`
}

function hexKey(coords: AxialCoordinates): string {
    return `${coords.q},${coords.r}`
}

function readHexes(): MapHex[] {
    return PRINTED_COLUMNS.flatMap((line, col) => {
        const match = /^(\d+): (.+)$/.exec(line)
        assertExists(match, `Unreadable map column ${col}`)
        const [, firstRow, tokens] = match
        return tokens.split(' ').map((token, index): MapHex => {
            const row = Number(firstRow) + index
            const place = { col, row, coords: printedHex(col, row) }
            const named = /^=([a-z-]+)$/.exec(token)
            if (named) {
                const [, id] = named
                const hex = NAMED_HEXES[id]
                assertExists(hex, `Unknown named hex ${id}`)
                return { id, ...hex, ...place }
            }
            const kind = KIND_LETTERS[token]
            assertExists(kind, `Unreadable map token ${token}`)
            return { id: positionId(col, row), kind, ...place }
        })
    })
}

export const MAP_HEXES: readonly MapHex[] = readHexes()

const HEXES_BY_ID = new Map(MAP_HEXES.map((hex) => [hex.id, hex]))
const HEX_ID_BY_COORDS = new Map(MAP_HEXES.map((hex) => [hexKey(hex.coords), hex.id]))

const NEIGHBORS: ReadonlyMap<HexId, readonly HexId[]> = new Map(
    MAP_HEXES.map((hex) => [
        hex.id,
        Object.values(FlatNeighborOffsets)
            .map((offset) => HEX_ID_BY_COORDS.get(hexKey(addAxial(hex.coords, offset))))
            .filter((id) => id !== undefined)
    ])
)

export function mapHex(hexId: HexId): MapHex {
    const hex = HEXES_BY_ID.get(hexId)
    assertExists(hex, `Unknown hex ${hexId}`)
    return hex
}

export function isMapHex(hexId: HexId): boolean {
    return HEXES_BY_ID.has(hexId)
}

export function hexIdAt(col: number, row: number): HexId | undefined {
    return HEX_ID_BY_COORDS.get(hexKey(printedHex(col, row)))
}

export function neighboringHexes(hexId: HexId): readonly HexId[] {
    const neighbors = NEIGHBORS.get(hexId)
    assertExists(neighbors, `Unknown hex ${hexId}`)
    return neighbors
}

export function cityValue(hexId: HexId): number {
    const value = mapHex(hexId).value
    assertExists(value, `${hexId} prints no value`)
    return value
}

// Go West: Albuquerque, El Paso and the gray hexes between them.
export function isWestHex(hexId: HexId): boolean {
    const hex = mapHex(hexId)
    return hex.kind === HexKind.West || hex.west === true
}
