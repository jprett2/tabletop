import { HexOrientation } from '@tabletop/common'
import { BoardMap, type Hex, type MapDefinition } from '../data/boardMap.js'
import type * as ColoradoMap from '../data/coloradoMap.js'
import { hexIdAt } from '../data/hexes.js'

// An invented map for specs, never the game's. Pointy hexes; one impassable side, between hex.1.0
// and hex.1.1. It holds all four cities and all ten districts. Colorado Springs opens only onto
// difficult hexes and a pass; a long run of normal hexes below Trinidad leaves room for a railroad's
// every cube. The other six districts hang below the start of the run and come last in the hex list,
// so a spec that takes the first legal placement reaches them only once nothing else fits.
//
//   r 0    Denver     normal     difficult  pass       Leadville  difficult  Colorado Springs
//   r 1         normal     normal     difficult  normal     Aspen      difficult  pass
//   r 2    Pueblo     normal     normal     normal     normal     normal     difficult
//   r 3                         Trinidad   Silverton  Creede
//   r 4                              normal     normal     normal     ...
//   r 5                                   Crested B. Cripple C. Ouray      Georgetown Telluride  Lake City
//
//   (r 0: q 0 to 6; r 1: q 0 to 6; r 2: q -1 to 5; r 3: q 2 to 4; r 4: q 2 to 81; r 5: q 2 to 7)
const LONG_RUN: readonly Hex[] = Array.from({ length: 80 }, (_, index): Hex => ({
    id: hexIdAt({ q: index + 2, r: 4 }),
    terrain: 'normal'
}))

export const FIXTURE_MAP: MapDefinition = {
    orientation: HexOrientation.Pointy,
    hexes: [
        { id: 'hex.0.0', terrain: 'city', cityId: 'denver' },
        { id: 'hex.1.0', terrain: 'normal' },
        { id: 'hex.2.0', terrain: 'difficult' },
        { id: 'hex.3.0', terrain: 'pass', name: 'North Pass' },
        { id: 'hex.4.0', terrain: 'district', districtId: 'leadville' },
        { id: 'hex.5.0', terrain: 'difficult' },
        { id: 'hex.6.0', terrain: 'city', cityId: 'colorado-springs' },
        { id: 'hex.0.1', terrain: 'normal' },
        { id: 'hex.1.1', terrain: 'normal' },
        { id: 'hex.2.1', terrain: 'difficult' },
        { id: 'hex.3.1', terrain: 'normal' },
        { id: 'hex.4.1', terrain: 'district', districtId: 'aspen' },
        { id: 'hex.5.1', terrain: 'difficult' },
        { id: 'hex.6.1', terrain: 'pass', name: 'East Pass' },
        { id: 'hex.-1.2', terrain: 'city', cityId: 'pueblo' },
        { id: 'hex.0.2', terrain: 'normal' },
        { id: 'hex.1.2', terrain: 'normal' },
        { id: 'hex.2.2', terrain: 'normal' },
        { id: 'hex.3.2', terrain: 'normal' },
        { id: 'hex.4.2', terrain: 'normal' },
        { id: 'hex.5.2', terrain: 'difficult' },
        { id: 'hex.2.3', terrain: 'city', cityId: 'trinidad' },
        { id: 'hex.3.3', terrain: 'district', districtId: 'silverton' },
        { id: 'hex.4.3', terrain: 'district', districtId: 'creede' },
        ...LONG_RUN,
        { id: 'hex.2.5', terrain: 'district', districtId: 'crested-butte' },
        { id: 'hex.3.5', terrain: 'district', districtId: 'cripple-creek' },
        { id: 'hex.4.5', terrain: 'district', districtId: 'ouray' },
        { id: 'hex.5.5', terrain: 'district', districtId: 'georgetown' },
        { id: 'hex.6.5', terrain: 'district', districtId: 'telluride' },
        { id: 'hex.7.5', terrain: 'district', districtId: 'lake-city' }
    ],
    impassable: [['hex.1.0', 'hex.1.1']]
}

export const FIXTURE_BOARD = new BoardMap(FIXTURE_MAP)

// For a spec's `vi.mock` of the map module: the module as it is, with the fixture as the board.
export function withFixtureBoard(original: typeof ColoradoMap): typeof ColoradoMap {
    return { ...original, coloradoBoard: () => FIXTURE_BOARD }
}
