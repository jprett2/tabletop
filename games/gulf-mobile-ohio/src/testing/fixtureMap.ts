import { BoardMap, type Hex, type MapDefinition } from '../data/boardMap.js'
import { hexIdAtColumn, type HexId } from '../data/hexes.js'
import type { CityId } from '../data/ids.js'
import { SOUTH_CITIES, SOUTH_RAILROADS } from '../data/southMap.js'

// A test fixture, never a game map: an invented hex layout for the Southern US's named cities and
// railroads, so the rules can be specified before the printed board is transcribed. Columns 0 to 7
// run west to east, rows 0 to 5 north to south; each odd column sits half a hex lower. `.` is a
// rural hex, `^` a mountain.
//
// The rulebook's West Point example plays along row 3: Montgomery, two rural hexes, Macon and
// Columbus, none of them next to Atlanta.
type FixtureCell = '.' | '^' | CityId

const FIXTURE_ROWS: readonly (readonly FixtureCell[])[] = [
    [
        'south-memphis',
        '.',
        '.',
        'south-knoxville',
        '.',
        'south-lynchburg',
        'south-richmond',
        'south-norfolk'
    ],
    ['.', '^', 'south-atlanta', '.', '^', '.', '.', '.'],
    ['.', '.', '.', '.', '.', '.', '.', 'south-wilmington'],
    ['south-montgomery', '.', '.', 'south-macon', 'south-columbus', '.', 'south-charleston', '.'],
    ['.', '^', '.', '.', '.', 'south-savannah', '.', '.'],
    ['south-new-orleans', 'south-mobile', '.', '.', '.', '.', '.', '.']
]

export function fixtureHexId(col: number, row: number): HexId {
    return hexIdAtColumn({ col, row })
}

function fixtureHex(cell: FixtureCell, col: number, row: number): Hex {
    const id = fixtureHexId(col, row)
    switch (cell) {
        case '.':
            return { id, kind: 'rural' }
        case '^':
            return { id, kind: 'mountain' }
        default:
            return { id, kind: 'city', cityId: cell }
    }
}

export const FIXTURE_MAP: MapDefinition = {
    hexes: FIXTURE_ROWS.flatMap((cells, row) =>
        cells.map((cell, col) => fixtureHex(cell, col, row))
    ),
    cities: SOUTH_CITIES,
    railroads: SOUTH_RAILROADS
}

export const FIXTURE_BOARD = new BoardMap(FIXTURE_MAP)
