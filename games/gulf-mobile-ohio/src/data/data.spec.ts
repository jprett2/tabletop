import { describe, expect, it } from 'vitest'
import { BOARD_MAPS } from './boardMaps.js'
import {
    CHARTER_BONUS_VP,
    CITY_VP,
    COLOUR_VP,
    CUBE_COST,
    PLUS_ONE_BONUS_VP,
    TWO_VP_CITY_VP
} from './building.js'
import { CUBE_SUPPLY, RAILROAD_COLOURS } from './colours.js'
import { MAP_IDS, MAP_RULES } from './maps.js'
import { PLAYER_COUNTS, STARTING_CASH } from './playerCounts.js'

describe('rule data', () => {
    it('has six railroad colours with 32, 26, 20, 16, 12 and 6 cubes', () => {
        expect(RAILROAD_COLOURS).toEqual(['green', 'yellow', 'red', 'blue', 'black', 'purple'])
        expect(CUBE_SUPPLY).toEqual({
            green: 32,
            yellow: 26,
            red: 20,
            blue: 16,
            black: 12,
            purple: 6
        })
    })

    it('gives each player $40, $30 or $24 with 3, 4 or 5 players (rules-interpretations: Players and money)', () => {
        expect(PLAYER_COUNTS).toEqual([3, 4, 5])
        expect(STARTING_CASH).toEqual({ 3: 40, 4: 30, 5: 24 })
    })

    it('charges $3 a cube and scores a city 1, the 2 VP city 2, a colour 1, a charter 1 and a "+1" railroad 1 more', () => {
        expect(CUBE_COST).toBe(3)
        expect(CITY_VP).toBe(1)
        expect(TWO_VP_CITY_VP).toBe(2)
        expect(COLOUR_VP).toBe(1)
        expect(CHARTER_BONUS_VP).toBe(1)
        expect(PLUS_ONE_BONUS_VP).toBe(1)
    })
})

describe('the Southern US (rules-interpretations: Maps and their starting railroads)', () => {
    const board = BOARD_MAPS.south

    it('starts with eight railroads, each at its one home city', () => {
        const starting = board.railroads.filter((railroad) => railroad.starting)
        expect(
            starting.map((railroad) => [railroad.id, railroad.abbreviation, railroad.startCityIds])
        ).toEqual([
            ['south-sc', 'SC', ['south-charleston']],
            ['south-vc', 'VC', ['south-richmond']],
            ['south-np', 'N&P', ['south-norfolk']],
            ['south-gmo', 'GM&O', ['south-mobile']],
            ['south-mc', 'M&C', ['south-memphis']],
            ['south-cen', 'CEN', ['south-savannah']],
            ['south-ww', 'W&W', ['south-wilmington']],
            ['south-noj', 'NO&J', ['south-new-orleans']]
        ])
    })

    it('names the railroads in full', () => {
        expect(board.railroad('south-gmo').name).toBe('Gulf, Mobile & Ohio')
        expect(board.railroad('south-vt').name).toBe('Virginia & Tennessee')
    })

    it('gives the three "+1" railroads, VC, M&C and GM&O, their extra point', () => {
        expect(
            board.railroads.filter((railroad) => railroad.plusOne).map((railroad) => railroad.id)
        ).toEqual(['south-vc', 'south-gmo', 'south-mc'])
    })

    it('lets V&T, M&W and WP start in either of two cities', () => {
        expect(board.railroad('south-vt').startCityIds).toEqual([
            'south-knoxville',
            'south-lynchburg'
        ])
        expect(board.railroad('south-mw').startCityIds).toEqual(['south-atlanta', 'south-macon'])
        expect(board.railroad('south-wp').startCityIds).toEqual([
            'south-atlanta',
            'south-montgomery'
        ])
        for (const railroadId of ['south-vt', 'south-mw', 'south-wp'] as const) {
            expect(board.railroad(railroadId).starting).toBe(false)
        }
    })

    it('makes Atlanta its one 2 VP city', () => {
        expect(board.cities.filter((city) => city.twoVp).map((city) => city.id)).toEqual([
            'south-atlanta'
        ])
    })

    it('forces South Carolina as the first charter and adds no random railroad', () => {
        expect(MAP_RULES.south).toEqual({
            forcedFirstCharter: 'south-sc',
            extraRandomStarter: false
        })
    })
})

describe('the expansion maps (rules-interpretations: Maps and their starting railroads)', () => {
    it('starts France with seven railroads, one home each, named for their cities', () => {
        const starting = BOARD_MAPS.france.railroads.filter((railroad) => railroad.starting)
        expect(
            starting.map((railroad) => [railroad.id, railroad.name, railroad.startCityIds])
        ).toEqual([
            ['france-lille', 'Lille', ['france-lille']],
            ['france-paris', 'Paris', ['france-paris']],
            ['france-strasbourg', 'Strasbourg', ['france-strasbourg']],
            ['france-tours', 'Tours', ['france-tours']],
            ['france-lyon', 'Lyon', ['france-lyon']],
            ['france-bordeaux', 'Bordeaux', ['france-bordeaux']],
            ['france-nimes', 'Nîmes', ['france-nimes']]
        ])
    })

    it('starts Germany with seven railroads, one home each, named for their cities', () => {
        const starting = BOARD_MAPS.germany.railroads.filter((railroad) => railroad.starting)
        expect(
            starting.map((railroad) => [railroad.id, railroad.name, railroad.startCityIds])
        ).toEqual([
            ['germany-hamburg', 'Hamburg', ['germany-hamburg']],
            ['germany-berlin', 'Berlin', ['germany-berlin']],
            ['germany-dortmund', 'Dortmund', ['germany-dortmund']],
            ['germany-kassel', 'Kassel', ['germany-kassel']],
            ['germany-leipzig', 'Leipzig', ['germany-leipzig']],
            ['germany-karlsruhe', 'Karlsruhe', ['germany-karlsruhe']],
            ['germany-munchen', 'München', ['germany-munchen']]
        ])
    })

    it.each(['france', 'germany'] as const)(
        'has no "+1" railroad, no forced first charter and no 2 VP city on %s',
        (mapId) => {
            const board = BOARD_MAPS[mapId]
            expect(board.railroads.some((railroad) => railroad.plusOne)).toBe(false)
            expect(board.cities.some((city) => city.twoVp)).toBe(false)
            expect(MAP_RULES[mapId].forcedFirstCharter).toBeUndefined()
        }
    )

    it('adds one random railroad to the starting set on Germany only', () => {
        expect(MAP_RULES.germany.extraRandomStarter).toBe(true)
        expect(MAP_RULES.france.extraRandomStarter).toBe(false)
    })
})

describe('every map', () => {
    it.each(MAP_IDS)('keys its city and railroad ids with the map id (%s)', (mapId) => {
        const board = BOARD_MAPS[mapId]
        for (const city of board.cities) {
            expect(city.id.startsWith(`${mapId}-`)).toBe(true)
        }
        for (const railroad of board.railroads) {
            expect(railroad.id.startsWith(`${mapId}-`)).toBe(true)
            for (const cityId of railroad.startCityIds) {
                expect(board.cities.map((city) => city.id)).toContain(cityId)
            }
        }
    })
})
