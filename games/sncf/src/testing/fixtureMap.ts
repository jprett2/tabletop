import { HexOrientation } from '@tabletop/common'
import type { City, CityId, Hex, MapDefinition } from '../data/boardMap.js'
import type { HexId } from '../data/hexes.js'

// An invented France-like map for specs, never the game's: it is not registered, and only the
// `BoardMap` a spec builds from it reads it. It borrows France's ids (`map.fr`, `hex.fr.…`,
// `city.fr.…`), Marseille's among them, at invented positions.
//
// Flat hexes, `hex.fr.<col>-<drow>`; the neighbours of (c, d) are (c, d±2) and (c±1, d±1).
//
//   col:      0          1          2          3          4          5
//   drow 0   0-0                   Aube Y                4-0
//   drow 1              1-1                   3-1                   Brie P
//   drow 2   0-2                   S1                    4-2
//   drow 3              S6                    S2                    5-3
//   drow 4   Caux R                PARIS                 Dole Y
//   drow 5              S5                    S3                    5-5
//   drow 6   0-6                   S4                    Eure Y
//   drow 7              1-7                   3-7                   5-7
//   drow 8   0-8                   Marseille B           4-8
//
// Paris (2-4) is closed, ringed by the six suburbs S1 to S6. Cities: Aube, Dole and Eure yellow,
// Brie purple, Caux red, Marseille blue. A heavy black line parts Dole (4-4) from 5-5.

export const FIXTURE_PARIS_HEX: HexId = 'hex.fr.2-4'
export const FIXTURE_SUBURB_HEXES: readonly HexId[] = [
    'hex.fr.2-2',
    'hex.fr.3-3',
    'hex.fr.3-5',
    'hex.fr.2-6',
    'hex.fr.1-5',
    'hex.fr.1-3'
]
export const AUBE: CityId = 'city.fr.aube'
export const BRIE: CityId = 'city.fr.brie'
export const CAUX: CityId = 'city.fr.caux'
export const DOLE: CityId = 'city.fr.dole'
export const EURE: CityId = 'city.fr.eure'
export const FIXTURE_MARSEILLE: CityId = 'city.fr.marseille'
export const AUBE_HEX: HexId = 'hex.fr.2-0'
export const BRIE_HEX: HexId = 'hex.fr.5-1'
export const CAUX_HEX: HexId = 'hex.fr.0-4'
export const DOLE_HEX: HexId = 'hex.fr.4-4'
export const EURE_HEX: HexId = 'hex.fr.4-6'
export const FIXTURE_MARSEILLE_HEX: HexId = 'hex.fr.2-8'
export const IMPASSABLE_FROM_DOLE: HexId = 'hex.fr.5-5'

const FIXTURE_CITIES: readonly City[] = [
    { id: AUBE, name: 'Aube', hexId: AUBE_HEX, colour: 'yellow' },
    { id: BRIE, name: 'Brie', hexId: BRIE_HEX, colour: 'purple' },
    { id: CAUX, name: 'Caux', hexId: CAUX_HEX, colour: 'red' },
    { id: DOLE, name: 'Dole', hexId: DOLE_HEX, colour: 'yellow' },
    { id: EURE, name: 'Eure', hexId: EURE_HEX, colour: 'yellow' },
    { id: FIXTURE_MARSEILLE, name: 'Marseille', hexId: FIXTURE_MARSEILLE_HEX, colour: 'blue' }
]

const rural = (id: HexId): Hex => ({ id, kind: 'rural' })
const city = (id: HexId, cityId: CityId): Hex => ({ id, kind: 'city', cityId })

const FIXTURE_HEXES: readonly Hex[] = [
    rural('hex.fr.0-0'),
    city(AUBE_HEX, AUBE),
    rural('hex.fr.4-0'),
    rural('hex.fr.1-1'),
    rural('hex.fr.3-1'),
    city(BRIE_HEX, BRIE),
    rural('hex.fr.0-2'),
    { id: 'hex.fr.2-2', kind: 'suburb', suburbId: 'suburb-1' },
    rural('hex.fr.4-2'),
    { id: 'hex.fr.1-3', kind: 'suburb', suburbId: 'suburb-6' },
    { id: 'hex.fr.3-3', kind: 'suburb', suburbId: 'suburb-2' },
    rural('hex.fr.5-3'),
    city(CAUX_HEX, CAUX),
    { id: FIXTURE_PARIS_HEX, kind: 'paris' },
    city(DOLE_HEX, DOLE),
    { id: 'hex.fr.1-5', kind: 'suburb', suburbId: 'suburb-5' },
    { id: 'hex.fr.3-5', kind: 'suburb', suburbId: 'suburb-3' },
    rural(IMPASSABLE_FROM_DOLE),
    rural('hex.fr.0-6'),
    { id: 'hex.fr.2-6', kind: 'suburb', suburbId: 'suburb-4' },
    city(EURE_HEX, EURE),
    rural('hex.fr.1-7'),
    rural('hex.fr.3-7'),
    rural('hex.fr.5-7'),
    rural('hex.fr.0-8'),
    city(FIXTURE_MARSEILLE_HEX, FIXTURE_MARSEILLE),
    rural('hex.fr.4-8')
]

export const FIXTURE_MAP: MapDefinition = {
    id: 'map.fr',
    key: 'fr',
    orientation: HexOrientation.Flat,
    hexes: FIXTURE_HEXES,
    cities: FIXTURE_CITIES,
    impassable: [[DOLE_HEX, IMPASSABLE_FROM_DOLE]]
}

// An invented Germany-like map, never the game's: no Paris and no suburbs, with Berlin (white)
// at 0-0, a blue city Elbe at 2-0 and a rural hex between them at 1-1.
export const ELBE: CityId = 'city.de.elbe'
export const GERMANY_FIXTURE_BERLIN_HEX: HexId = 'hex.de.0-0'
export const ELBE_HEX: HexId = 'hex.de.2-0'

export const GERMANY_FIXTURE_MAP: MapDefinition = {
    id: 'map.de',
    key: 'de',
    orientation: HexOrientation.Flat,
    hexes: [
        { id: GERMANY_FIXTURE_BERLIN_HEX, kind: 'city', cityId: 'city.de.berlin' },
        { id: 'hex.de.1-1', kind: 'rural' },
        { id: ELBE_HEX, kind: 'city', cityId: ELBE }
    ],
    cities: [
        {
            id: 'city.de.berlin',
            name: 'Berlin',
            hexId: GERMANY_FIXTURE_BERLIN_HEX,
            colour: 'white'
        },
        { id: ELBE, name: 'Elbe', hexId: ELBE_HEX, colour: 'blue' }
    ],
    impassable: []
}
