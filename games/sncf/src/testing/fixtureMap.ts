import { HexOrientation } from '@tabletop/common'
import type { City, CityId, Hex, MapDefinition } from '../data/boardMap.js'
import { BERLIN } from '../data/germanyMap.js'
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

// An invented Germany-like map, never the game's: no Paris and no suburbs, cities of all five
// colours with Berlin (white) among them, and heavy black lines. Flat hexes, `hex.de.<col>-<drow>`,
// columns 0 to 8, drow 0 to 10 in the even columns and 1 to 9 in the odd ones.
//
//   col:      0         1         2         3         4         5         6         7         8
//   drow 0   Berlin W            Elbe B              .                   .                   .
//   drow 1             .                   .                   .                   Oder B
//   drow 2   .                   .                   .                   .                   Mosel Y
//   drow 3             .                   .                   Main P              .
//   drow 4   Isar Y              Weser Y             .                   Lahn Y              .
//   drow 5             .                   .                   .                   .
//   drow 6   .                   .                   Saale R             .                   .
//   drow 7             Harz P              .                   .                   .
//   drow 8   .                   .                   .                   .                   .
//   drow 9             .                   Rhein R             .                   .
//   drow 10  .                   .                   Inn B               .                   Ruhr P
//
// Heavy black lines part Saale (4-6) from 5-5, and make Ruhr (8-10), in the corner, an island:
// lines part it from both its neighbours, 8-8 and 7-9, so only a start puts a railroad in it.
// Every other city lies at least 4 hexes from Ruhr.
export const ELBE: CityId = 'city.de.elbe'
export const ODER: CityId = 'city.de.oder'
export const MOSEL: CityId = 'city.de.mosel'
export const MAIN: CityId = 'city.de.main'
export const ISAR: CityId = 'city.de.isar'
export const WESER: CityId = 'city.de.weser'
export const LAHN: CityId = 'city.de.lahn'
export const SAALE: CityId = 'city.de.saale'
export const HARZ: CityId = 'city.de.harz'
export const RHEIN: CityId = 'city.de.rhein'
export const INN: CityId = 'city.de.inn'
export const RUHR: CityId = 'city.de.ruhr'
export const GERMANY_FIXTURE_BERLIN_HEX: HexId = 'hex.de.0-0'
export const ELBE_HEX: HexId = 'hex.de.2-0'
export const ODER_HEX: HexId = 'hex.de.7-1'
export const MOSEL_HEX: HexId = 'hex.de.8-2'
export const MAIN_HEX: HexId = 'hex.de.5-3'
export const ISAR_HEX: HexId = 'hex.de.0-4'
export const WESER_HEX: HexId = 'hex.de.2-4'
export const LAHN_HEX: HexId = 'hex.de.6-4'
export const SAALE_HEX: HexId = 'hex.de.4-6'
export const HARZ_HEX: HexId = 'hex.de.1-7'
export const RHEIN_HEX: HexId = 'hex.de.3-9'
export const INN_HEX: HexId = 'hex.de.4-10'
export const RUHR_HEX: HexId = 'hex.de.8-10'
export const IMPASSABLE_FROM_SAALE: HexId = 'hex.de.5-5'
// The purple cities, which end a game on Germany once each holds a railroad.
export const GERMANY_FIXTURE_PURPLE_HEXES: readonly HexId[] = [MAIN_HEX, HARZ_HEX, RUHR_HEX]

const GERMANY_FIXTURE_CITIES: readonly City[] = [
    { id: BERLIN, name: 'Berlin', hexId: GERMANY_FIXTURE_BERLIN_HEX, colour: 'white' },
    { id: ELBE, name: 'Elbe', hexId: ELBE_HEX, colour: 'blue' },
    { id: ODER, name: 'Oder', hexId: ODER_HEX, colour: 'blue' },
    { id: MOSEL, name: 'Mosel', hexId: MOSEL_HEX, colour: 'yellow' },
    { id: MAIN, name: 'Main', hexId: MAIN_HEX, colour: 'purple' },
    { id: ISAR, name: 'Isar', hexId: ISAR_HEX, colour: 'yellow' },
    { id: WESER, name: 'Weser', hexId: WESER_HEX, colour: 'yellow' },
    { id: LAHN, name: 'Lahn', hexId: LAHN_HEX, colour: 'yellow' },
    { id: SAALE, name: 'Saale', hexId: SAALE_HEX, colour: 'red' },
    { id: HARZ, name: 'Harz', hexId: HARZ_HEX, colour: 'purple' },
    { id: RHEIN, name: 'Rhein', hexId: RHEIN_HEX, colour: 'red' },
    { id: INN, name: 'Inn', hexId: INN_HEX, colour: 'blue' },
    { id: RUHR, name: 'Ruhr', hexId: RUHR_HEX, colour: 'purple' }
]

const GERMANY_FIXTURE_COLUMNS = 9
const GERMANY_FIXTURE_LAST_DROW = 10

function germanyFixtureHexes(): Hex[] {
    const cityOfHex = new Map<HexId, CityId>(
        GERMANY_FIXTURE_CITIES.map((germanCity) => [germanCity.hexId, germanCity.id])
    )
    const hexes: Hex[] = []
    for (let col = 0; col < GERMANY_FIXTURE_COLUMNS; col++) {
        for (let drow = col % 2; drow <= GERMANY_FIXTURE_LAST_DROW; drow += 2) {
            const id: HexId = `hex.de.${col}-${drow}`
            const cityId = cityOfHex.get(id)
            hexes.push(cityId === undefined ? rural(id) : city(id, cityId))
        }
    }
    return hexes
}

export const GERMANY_FIXTURE_MAP: MapDefinition = {
    id: 'map.de',
    key: 'de',
    orientation: HexOrientation.Flat,
    hexes: germanyFixtureHexes(),
    cities: GERMANY_FIXTURE_CITIES,
    impassable: [
        [SAALE_HEX, IMPASSABLE_FROM_SAALE],
        [RUHR_HEX, 'hex.de.8-8'],
        [RUHR_HEX, 'hex.de.7-9']
    ]
}
