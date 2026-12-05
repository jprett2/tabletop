import { Color } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { Value } from 'typebox/value'
import { RAILROAD_FREE_SEAT_COLORS, SIXTH_SEAT_COLOR, SncfColors } from '../definition/colors.js'
import { SncfInfo } from '../definition/info.js'
import { FIXTURE_MAP } from '../testing/fixtureMap.js'
import { CITY_COLOURS } from './boardMap.js'
import { CITY_POINTS, pointsOfColour } from './cityPoints.js'
import { BUILD_LIMIT, OVER_LIMIT_PENALTY } from './limits.js'
import { MAP_IDS } from './maps.js'
import {
    OPENING_DRAW,
    PLAYER_COUNTS,
    STOCK_LIMIT,
    openingDraw,
    stockLimit
} from './playerCounts.js'
import {
    bagCubesPerRailroad,
    CUBES_PER_RAILROAD,
    MARKERS_PER_RAILROAD,
    RAILROAD_IDS,
    RAILROADS,
    RailroadId,
    STARTING_TRACK_PER_RAILROAD
} from './railroads.js'

describe('railroads (Components)', () => {
    it('lists six railroads by their printed colour: red, blue, green, yellow, purple, black', () => {
        expect(RAILROADS.map((railroad) => railroad.id)).toEqual([
            'railroad.red',
            'railroad.blue',
            'railroad.green',
            'railroad.yellow',
            'railroad.purple',
            'railroad.black'
        ])
        expect(RAILROADS.map((railroad) => railroad.colour)).toEqual([
            Color.Red,
            Color.Blue,
            Color.Green,
            Color.Yellow,
            Color.Purple,
            Color.Black
        ])
        expect(RAILROADS.map((railroad) => railroad.id)).toEqual([...RAILROAD_IDS])
    })

    it('has no duplicate railroad id', () => {
        expect(new Set(RAILROAD_IDS).size).toBe(RAILROAD_IDS.length)
    })

    it('gives each railroad 33 cubes, 198 in all (rules-interpretations: Cubes)', () => {
        expect(CUBES_PER_RAILROAD).toBe(33)
        expect(RAILROADS.length * CUBES_PER_RAILROAD).toBe(198)
    })

    it('validates railroad ids with its schema', () => {
        expect(Value.Check(RailroadId, 'railroad.green')).toBe(true)
        expect(Value.Check(RailroadId, 'railroad.orange')).toBe(false)
    })
})

describe('the opening bag (Setup, rules-interpretations: Cubes)', () => {
    it('takes one cube of each colour for the points marker, on both maps', () => {
        expect(MARKERS_PER_RAILROAD).toBe(1)
    })

    it('starts one cube of each colour in a Paris Suburb on France, none on Germany', () => {
        expect(STARTING_TRACK_PER_RAILROAD).toEqual({ 'map.fr': 1, 'map.de': 0 })
    })

    it('holds 31 cubes of each colour on France and 32 on Germany', () => {
        expect(bagCubesPerRailroad('map.fr')).toBe(31)
        expect(bagCubesPerRailroad('map.de')).toBe(32)
    })

    it('holds enough for the largest opening draw on either map', () => {
        for (const mapId of MAP_IDS) {
            const bag = bagCubesPerRailroad(mapId) * RAILROAD_IDS.length
            for (const playerCount of PLAYER_COUNTS) {
                expect(openingDraw(playerCount) * playerCount).toBeLessThanOrEqual(bag)
            }
        }
    })
})

describe('the player-count tables (Setup, Stock Limit)', () => {
    it('has rows for exactly 3, 4, 5 and 6 players, the seats the title offers', () => {
        expect(PLAYER_COUNTS).toEqual([3, 4, 5, 6])
        expect(Object.keys(OPENING_DRAW).map(Number)).toEqual([...PLAYER_COUNTS])
        expect(Object.keys(STOCK_LIMIT).map(Number)).toEqual([...PLAYER_COUNTS])
        expect(PLAYER_COUNTS[0]).toBe(SncfInfo.metadata.minPlayers)
        expect(PLAYER_COUNTS.at(-1)).toBe(SncfInfo.metadata.maxPlayers)
    })

    it('draws 10 / 8 / 6 / 5 cubes for 3 / 4 / 5 / 6 players', () => {
        expect(PLAYER_COUNTS.map(openingDraw)).toEqual([10, 8, 6, 5])
    })

    it('limits stock to 20 / 15 / 12 / 10 shares for 3 / 4 / 5 / 6 players', () => {
        expect(PLAYER_COUNTS.map(stockLimit)).toEqual([20, 15, 12, 10])
    })

    it('has no row for a player count the game does not seat', () => {
        expect(() => openingDraw(2)).toThrow()
        expect(() => stockLimit(7)).toThrow()
    })
})

describe('city points (Build Railroad Track, Germany)', () => {
    it('scores France’s yellow 1, purple 2, red 3 and Marseille’s blue 4, and no white city', () => {
        expect(CITY_POINTS['map.fr']).toEqual({ yellow: 1, purple: 2, red: 3, blue: 4 })
        expect(() => pointsOfColour('map.fr', 'white')).toThrow()
    })

    it('scores Germany’s yellow 1, purple 2, red 3, blue 4 and Berlin’s white 8', () => {
        expect(CITY_POINTS['map.de']).toEqual({ yellow: 1, purple: 2, red: 3, blue: 4, white: 8 })
        expect(CITY_COLOURS.map((colour) => pointsOfColour('map.de', colour))).toEqual([
            1, 2, 3, 4, 8
        ])
    })

    it('scores every city of the fixture map', () => {
        for (const city of FIXTURE_MAP.cities) {
            expect(pointsOfColour(FIXTURE_MAP.id, city.colour)).toBeGreaterThan(0)
        }
    })
})

describe('turn limits (Build Railroad Track, Stock Limit)', () => {
    it('builds at most 5 track a turn', () => {
        expect(BUILD_LIMIT).toBe(5)
    })

    it('costs 20 points for each share over the stock limit', () => {
        expect(OVER_LIMIT_PENALTY).toBe(20)
    })
})

describe('seat colours', () => {
    it('keeps the first five seats apart from the railroad colours, and gives green only to a sixth seat (the six-player exception)', () => {
        const railroadColours = RAILROADS.map((railroad) => railroad.colour)
        expect(RAILROAD_FREE_SEAT_COLORS).toHaveLength(5)
        expect(RAILROAD_FREE_SEAT_COLORS.some((color) => railroadColours.includes(color))).toBe(
            false
        )
        expect(SIXTH_SEAT_COLOR).toBe(Color.Green)
        expect(SncfColors).toHaveLength(SncfInfo.metadata.maxPlayers)
    })
})
