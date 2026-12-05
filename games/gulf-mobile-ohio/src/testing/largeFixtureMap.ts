import { assert, assertExists } from '@tabletop/common'
import type { CityDefinition, Hex, MapDefinition, RailroadDefinition } from '../data/boardMap.js'
import { BoardMap } from '../data/boardMap.js'
import { boardMap } from '../data/boardMaps.js'
import { hexIdAtColumn } from '../data/hexes.js'
import { CITY_IDS, RAILROAD_IDS } from '../data/ids.js'
import type { MapId } from '../data/maps.js'

// A second test fixture, never a game map: an invented board about the size of a printed one, so
// seeded whole games can run long enough to reach every end. It is generated from the short
// description below, not listed hex by hex. Its cities and railroads borrow the schema's ids, every
// city id and the first twenty railroad ids, under plainly invented names ("City 01", "Line A");
// nothing in it follows a printed board.
type LargeFixtureDescription = {
    columns: number
    rows: number
    // Each city's hex, in the order of the schema's city ids.
    cities: readonly (readonly [col: number, row: number])[]
    // The position in `cities` of the city scoring two victory points.
    twoVpCity: number
    mountains: readonly (readonly [col: number, row: number])[]
    // Each railroad's start cities, as positions in `cities`, in the order of the schema's railroad
    // ids: one, its home, for a starting railroad; two for the others.
    railroads: readonly (readonly number[])[]
    // Positions in `railroads` of those adding a point to the charter bonus.
    plusOne: readonly number[]
}

// Columns 0 to 14 run west to east, rows 0 to 9 north to south; each odd column sits half a hex
// lower. Cities 04, 10, 21 and 28 start no railroad; Line A, the first charter forced on the
// Southern US, starts in City 01.
const LARGE_FIXTURE: LargeFixtureDescription = {
    columns: 15,
    rows: 10,
    cities: [
        [1, 0],
        [4, 0],
        [7, 0],
        [10, 0],
        [13, 0],
        [0, 2],
        [3, 2],
        [6, 2],
        [9, 2],
        [12, 2],
        [14, 2],
        [1, 4],
        [4, 4],
        [7, 4],
        [10, 4],
        [13, 4],
        [0, 6],
        [3, 6],
        [6, 6],
        [9, 6],
        [12, 6],
        [14, 6],
        [2, 8],
        [5, 8],
        [8, 8],
        [11, 8],
        [14, 8],
        [0, 9]
    ],
    twoVpCity: 13,
    mountains: [
        [2, 1],
        [5, 1],
        [13, 1],
        [5, 3],
        [8, 3],
        [11, 3],
        [3, 5],
        [6, 5],
        [9, 5],
        [12, 5],
        [1, 7],
        [4, 7],
        [7, 7],
        [10, 7],
        [13, 7],
        [9, 9]
    ],
    railroads: [
        [0],
        [5],
        [10],
        [16],
        [22],
        [26],
        [13],
        [19],
        [1, 2],
        [4, 6],
        [7, 8],
        [11, 12],
        [14, 15],
        [17, 18],
        [21, 23],
        [24, 25],
        [2, 7],
        [8, 12],
        [15, 21],
        [6, 24]
    ],
    plusOne: [1, 5, 9, 13, 17]
}

const LINE_LETTERS = 'ABCDEFGHIJKLMNOPQRST'

function at<T>(list: readonly T[], index: number, what: string): T {
    const item = list[index]
    assertExists(item, `The large fixture has no ${what} ${index}`)
    return item
}

function cellKey([col, row]: readonly [number, number]): string {
    return `${col},${row}`
}

export function largeFixtureMap(description: LargeFixtureDescription): MapDefinition {
    const cities: CityDefinition[] = description.cities.map((_, index) => ({
        id: at(CITY_IDS, index, 'city id'),
        name: `City ${String(index + 1).padStart(2, '0')}`,
        twoVp: index === description.twoVpCity
    }))
    const railroads: RailroadDefinition[] = description.railroads.map((starts, index) => ({
        id: at(RAILROAD_IDS, index, 'railroad id'),
        abbreviation: at([...LINE_LETTERS], index, 'line letter'),
        name: `Line ${at([...LINE_LETTERS], index, 'line letter')}`,
        startCityIds: starts.map((city) => at(cities, city, 'city').id),
        starting: starts.length === 1,
        plusOne: description.plusOne.includes(index)
    }))

    const cityAt = new Map(description.cities.map((cell, index) => [cellKey(cell), index]))
    const mountains = new Set(description.mountains.map(cellKey))
    assert(cityAt.size === description.cities.length, 'The large fixture puts two cities in a hex')
    for (const [col, row] of [...description.cities, ...description.mountains]) {
        assert(
            col >= 0 && col < description.columns && row >= 0 && row < description.rows,
            `The large fixture's hex ${col},${row} is off the board`
        )
    }

    const hexes: Hex[] = []
    for (let col = 0; col < description.columns; col++) {
        for (let row = 0; row < description.rows; row++) {
            const id = hexIdAtColumn({ col, row })
            const key = cellKey([col, row])
            const city = cityAt.get(key)
            if (city !== undefined) {
                assert(!mountains.has(key), `${id} is both a city and a mountain`)
                hexes.push({ id, kind: 'city', cityId: at(cities, city, 'city').id })
            } else {
                hexes.push({ id, kind: mountains.has(key) ? 'mountain' : 'rural' })
            }
        }
    }
    return { hexes, cities, railroads }
}

export const LARGE_FIXTURE_BOARD = new BoardMap(largeFixtureMap(LARGE_FIXTURE))

// For specs only: the Southern US played on the large fixture, France and Germany on their own.
export function largeFixtureBoardFor(mapId: MapId): BoardMap {
    return mapId === 'south' ? LARGE_FIXTURE_BOARD : boardMap(mapId)
}
