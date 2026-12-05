import { BoardMap, type MapHex } from '../data/boardMap.js'
import type { BusinessInterest } from '../data/cards.js'
import type { HexId } from '../data/hexes.js'
import type { TrackCube } from '../model/gameState.js'

// A small board holding every hex kind, for specs only. In printed rows (doubled columns):
//
//   row 0:  Trieste  .  Alba  .  Brena  h  Corvo  .
//   row 1:     .   m   .  Dravo  .   A   A
//   row 2:  Elm   h   .  Fara  .   A  Istanbul  .
//
// `.` plain, `h` hills, `m` mountain, `A` an Istanbul Approach. Alba, Elm and Fara are Towns,
// Brena a Minor City, Corvo a Major City and Dravo a Major Capital.
export const FX = {
    trieste: 'hex.0-0',
    plainNorthWest: 'hex.0-2',
    alba: 'hex.0-4',
    plainAlbaBrena: 'hex.0-6',
    brena: 'hex.0-8',
    hillsBrenaCorvo: 'hex.0-10',
    corvo: 'hex.0-12',
    plainNorthEast: 'hex.0-14',
    plainWest: 'hex.1-1',
    mountain: 'hex.1-3',
    plainAlbaFara: 'hex.1-5',
    dravo: 'hex.1-7',
    plainBrenaDravo: 'hex.1-9',
    approachNorth: 'hex.1-11',
    approachEast: 'hex.1-13',
    elm: 'hex.2-0',
    hillsElm: 'hex.2-2',
    plainSouth: 'hex.2-4',
    fara: 'hex.2-6',
    plainFaraDravo: 'hex.2-8',
    approachWest: 'hex.2-10',
    istanbul: 'hex.2-12',
    plainSouthEast: 'hex.2-14'
} as const satisfies Record<string, HexId>

const FIXTURE_HEXES: readonly MapHex[] = [
    { id: FX.trieste, kind: 'trieste', name: 'Trieste' },
    { id: FX.plainNorthWest, kind: 'plain' },
    { id: FX.alba, kind: 'town', name: 'Alba' },
    { id: FX.plainAlbaBrena, kind: 'plain' },
    { id: FX.brena, kind: 'minor-city', name: 'Brena' },
    { id: FX.hillsBrenaCorvo, kind: 'hills' },
    { id: FX.corvo, kind: 'major-city', name: 'Corvo' },
    { id: FX.plainNorthEast, kind: 'plain' },
    { id: FX.plainWest, kind: 'plain' },
    { id: FX.mountain, kind: 'mountain' },
    { id: FX.plainAlbaFara, kind: 'plain' },
    { id: FX.dravo, kind: 'major-capital', name: 'Dravo' },
    { id: FX.plainBrenaDravo, kind: 'plain' },
    { id: FX.approachNorth, kind: 'istanbul-approach' },
    { id: FX.approachEast, kind: 'istanbul-approach' },
    { id: FX.elm, kind: 'town', name: 'Elm' },
    { id: FX.hillsElm, kind: 'hills' },
    { id: FX.plainSouth, kind: 'plain' },
    { id: FX.fara, kind: 'town', name: 'Fara' },
    { id: FX.plainFaraDravo, kind: 'plain' },
    { id: FX.approachWest, kind: 'istanbul-approach' },
    { id: FX.istanbul, kind: 'istanbul', name: 'Istanbul' },
    { id: FX.plainSouthEast, kind: 'plain' }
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
