import { BoardMap, type MapHex } from '../data/boardMap.js'
import type { BusinessInterest } from '../data/cards.js'
import type { HexId } from '../data/hexes.js'
import type { TrackCube } from '../model/gameState.js'

// A small board holding every hex kind, for specs only. In printed rows (doubled columns):
//
//   row 0:  Lisbon  .  Alba  .  Brena  h  Corvo  .
//   row 1:      .   r   .  Dravo  .   M   M
//   row 2:  Elm    h   .  Fara   .   M  Madrid  M
//   row 3:                           M   M
//
// `.` plain, `h` hills, `r` river, `M` an outer Madrid hex around inner Madrid. Alba, Elm and
// Fara are Towns, Brena and Dravo Minor Cities and Corvo a Major City.
export const FX = {
    lisbon: 'hex.0-0',
    plainNorthWest: 'hex.0-2',
    alba: 'hex.0-4',
    plainAlbaBrena: 'hex.0-6',
    brena: 'hex.0-8',
    hillsBrenaCorvo: 'hex.0-10',
    corvo: 'hex.0-12',
    plainNorthEast: 'hex.0-14',
    plainWest: 'hex.1-1',
    river: 'hex.1-3',
    plainAlbaFara: 'hex.1-5',
    dravo: 'hex.1-7',
    plainBrenaDravo: 'hex.1-9',
    outerNorthWest: 'hex.1-11',
    outerNorthEast: 'hex.1-13',
    elm: 'hex.2-0',
    hillsElm: 'hex.2-2',
    plainSouth: 'hex.2-4',
    fara: 'hex.2-6',
    plainFaraDravo: 'hex.2-8',
    outerWest: 'hex.2-10',
    madrid: 'hex.2-12',
    outerEast: 'hex.2-14',
    outerSouthWest: 'hex.3-11',
    outerSouthEast: 'hex.3-13'
} as const satisfies Record<string, HexId>

const FIXTURE_HEXES: readonly MapHex[] = [
    { id: FX.lisbon, kind: 'lisbon', name: 'Lisbon' },
    { id: FX.plainNorthWest, kind: 'plain' },
    { id: FX.alba, kind: 'town', name: 'Alba' },
    { id: FX.plainAlbaBrena, kind: 'plain' },
    { id: FX.brena, kind: 'minor-city', name: 'Brena' },
    { id: FX.hillsBrenaCorvo, kind: 'hills' },
    { id: FX.corvo, kind: 'major-city', name: 'Corvo' },
    { id: FX.plainNorthEast, kind: 'plain' },
    { id: FX.plainWest, kind: 'plain' },
    { id: FX.river, kind: 'river' },
    { id: FX.plainAlbaFara, kind: 'plain' },
    { id: FX.dravo, kind: 'minor-city', name: 'Dravo' },
    { id: FX.plainBrenaDravo, kind: 'plain' },
    { id: FX.outerNorthWest, kind: 'outer-madrid' },
    { id: FX.outerNorthEast, kind: 'outer-madrid' },
    { id: FX.elm, kind: 'town', name: 'Elm' },
    { id: FX.hillsElm, kind: 'hills' },
    { id: FX.plainSouth, kind: 'plain' },
    { id: FX.fara, kind: 'town', name: 'Fara' },
    { id: FX.plainFaraDravo, kind: 'plain' },
    { id: FX.outerWest, kind: 'outer-madrid' },
    { id: FX.madrid, kind: 'inner-madrid', name: 'Madrid' },
    { id: FX.outerEast, kind: 'outer-madrid' },
    { id: FX.outerSouthWest, kind: 'outer-madrid' },
    { id: FX.outerSouthEast, kind: 'outer-madrid' }
]

export const FIXTURE_MAP = new BoardMap({ hexes: FIXTURE_HEXES })

// Business Interests on the fixture board, for specs only.
export const FIXTURE_CARDS: readonly BusinessInterest[] = [
    { id: 'card.alba', hexId: FX.alba, value: 4 },
    { id: 'card.brena', hexId: FX.brena, value: 3 },
    { id: 'card.corvo', hexId: FX.corvo, value: 5 }
]

// Cubes placed in the order listed.
export function trackOf(...placements: [HexId, string][]): TrackCube[] {
    return placements.map(([hexId, playerId], index) => ({ hexId, playerId, order: index + 1 }))
}
