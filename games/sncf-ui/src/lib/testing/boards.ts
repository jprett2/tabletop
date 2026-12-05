import { HexOrientation } from '@tabletop/common'
import { BoardMap, flatHexId, pointyHexId, type Hex, type MapDefinition } from '@tabletop/sncf'

// Plain boards of rural hexes for the layout and zoom specs, as large as a printed map: flat ones
// as `hex.fr.<col>-<drow>`, pointy ones as `hex.fr.<row>-<dcol>`. Never a game's map.
export function plainBoard(orientation: HexOrientation, across: number, down: number): BoardMap {
    const hexes: Hex[] = []
    for (let a = 0; a < across; a++) {
        for (let b = a % 2; b < 2 * down; b += 2) {
            const id =
                orientation === HexOrientation.Flat
                    ? flatHexId('fr', { col: a, drow: b })
                    : pointyHexId('fr', { row: a, dcol: b })
            hexes.push({ id, kind: 'rural' })
        }
    }
    const definition: MapDefinition = {
        id: 'map.fr',
        key: 'fr',
        orientation,
        hexes,
        cities: [],
        impassable: []
    }
    return new BoardMap(definition)
}

// A board with no hex at all, as an untranscribed map is.
export function emptyBoard(): BoardMap {
    return new BoardMap({
        id: 'map.fr',
        key: 'fr',
        orientation: HexOrientation.Flat,
        hexes: [],
        cities: [],
        impassable: []
    })
}
