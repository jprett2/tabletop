import { describe, expect, it } from 'vitest'
import { Color } from '@tabletop/common'
import { TexasPacificColors } from '../definition/colors.js'
import {
    DALLAS,
    GALVESTON,
    HexKind,
    LITTLE_ROCK,
    MAP_HEXES,
    NEW_ORLEANS,
    OKLAHOMA_CITY,
    WICHITA,
    cityValue
} from './map.js'
import {
    OPENING_AUCTION_ORDER,
    RAILROADS,
    RAILROAD_IDS,
    RailroadId,
    buildableCubes,
    railroadDefinition,
    startCityRailroad,
    trackLimit
} from './railroads.js'
import {
    BASE_TRACK_COST,
    DECISIONS,
    DECISION_STEPS_TO_END,
    Decision,
    RANCH_MARKERS,
    RANCHES_TAKEN_TO_OPEN_TEXAS_PACIFIC,
    ROUNDS,
    startingCash
} from './rules.js'

describe('the railroads (Components)', () => {
    it('are the GH&H, Katy, MP, SP and T&P', () => {
        expect(RAILROAD_IDS).toEqual([
            RailroadId.GHH,
            RailroadId.KATY,
            RailroadId.MP,
            RailroadId.SP,
            RailroadId.TP
        ])
        expect(RAILROAD_IDS.map((id) => railroadDefinition(id).name)).toEqual([
            'Galveston, Houston & Henderson',
            'Missouri-Kansas-Texas',
            'Missouri Pacific',
            'Southern Pacific',
            'Texas & Pacific'
        ])
    })

    it('are red, blue, green, yellow and black', () => {
        expect(RAILROAD_IDS.map((id) => railroadDefinition(id).color)).toEqual([
            Color.Red,
            Color.Blue,
            Color.Green,
            Color.Yellow,
            Color.Black
        ])
    })

    it('sell 2, 4, 5, 6 and 3 certificates, 20 in all', () => {
        expect(RAILROAD_IDS.map((id) => railroadDefinition(id).shares)).toEqual([2, 4, 5, 6, 3])
        expect(RAILROADS.reduce((sum, railroad) => sum + railroad.shares, 0)).toBe(20)
    })

    it('have 14, 18, 20, 22 and 16 cubes, 90 in all', () => {
        expect(RAILROAD_IDS.map((id) => railroadDefinition(id).cubes)).toEqual([14, 18, 20, 22, 16])
        expect(RAILROADS.reduce((sum, railroad) => sum + railroad.cubes, 0)).toBe(90)
    })

    it('build 12, 16, 18, 20 and 14 track: the start cube and the income marker are never built (rulings: buildable track)', () => {
        expect(RAILROAD_IDS.map((id) => buildableCubes(id))).toEqual([12, 16, 18, 20, 14])
    })

    it('start in Galveston, Wichita, Little Rock, New Orleans and Dallas', () => {
        expect(RAILROAD_IDS.map((id) => railroadDefinition(id).startHexId)).toEqual([
            GALVESTON,
            WICHITA,
            LITTLE_ROCK,
            NEW_ORLEANS,
            DALLAS
        ])
    })

    it('start at incomes of $3, $4, $5 and $6; the T&P at $2, Dallas’s printed value', () => {
        expect(
            [RailroadId.GHH, RailroadId.KATY, RailroadId.MP, RailroadId.SP].map(
                (id) => railroadDefinition(id).startIncome
            )
        ).toEqual([3, 4, 5, 6])
        expect(railroadDefinition(RailroadId.TP).startIncome).toBeUndefined()
        expect(cityValue(DALLAS)).toBe(2)
    })

    it('hold each start city for its own railroad; Dallas is no start city (rulings: Dallas is open)', () => {
        expect(startCityRailroad(GALVESTON)).toBe(RailroadId.GHH)
        expect(startCityRailroad(WICHITA)).toBe(RailroadId.KATY)
        expect(startCityRailroad(LITTLE_ROCK)).toBe(RailroadId.MP)
        expect(startCityRailroad(NEW_ORLEANS)).toBe(RailroadId.SP)
        expect(startCityRailroad(DALLAS)).toBeUndefined()
        expect(startCityRailroad(OKLAHOMA_CITY)).toBeUndefined()
    })

    it('sell one certificate each of the GH&H, Katy, MP and SP, in that order, in the initial auctions', () => {
        expect(OPENING_AUCTION_ORDER).toEqual([
            RailroadId.GHH,
            RailroadId.KATY,
            RailroadId.MP,
            RailroadId.SP
        ])
    })

    it('build up to 3 track per Track Decision, and the T&P any number', () => {
        for (const id of [RailroadId.GHH, RailroadId.KATY, RailroadId.MP, RailroadId.SP]) {
            expect(trackLimit(id)).toBe(3)
        }
        expect(trackLimit(RailroadId.TP)).toBeUndefined()
    })

    it('leave the seats six colours of their own', () => {
        const railroadColors = RAILROADS.map((railroad) => railroad.color)
        expect(new Set(TexasPacificColors).size).toBe(6)
        expect(TexasPacificColors.filter((color) => railroadColors.includes(color))).toEqual([])
    })
})

describe('the Decisions (Turn)', () => {
    it('are Stock, Ranch and Track', () => {
        expect(DECISIONS).toEqual([Decision.Stock, Decision.Ranch, Decision.Track])
    })

    it('take 3, 4 and 5 moves to reach End (rulings: Decision track lengths)', () => {
        expect(DECISION_STEPS_TO_END).toEqual({
            [Decision.Stock]: 3,
            [Decision.Ranch]: 4,
            [Decision.Track]: 5
        })
    })
})

describe('the setup values (Setup)', () => {
    it('give each player $60, $40, $30, $24 or $20 for 2 to 6 players', () => {
        expect([2, 3, 4, 5, 6].map((players) => startingCash(players))).toEqual([
            60, 40, 30, 24, 20
        ])
    })

    it('have no setup for 1 or 7 players', () => {
        expect(() => startingCash(1)).toThrow()
        expect(() => startingCash(7)).toThrow()
    })

    it('charge a $2 base for each track', () => {
        expect(BASE_TRACK_COST).toBe(2)
    })

    it('play 8 rounds', () => {
        expect(ROUNDS).toBe(8)
    })

    it('have 22 Ranch markers, one for each ranch hex', () => {
        expect(RANCH_MARKERS).toBe(22)
        expect(MAP_HEXES.filter((hex) => hex.kind === HexKind.Ranch)).toHaveLength(RANCH_MARKERS)
    })

    it('open the T&P when the 6th Ranch marker is taken', () => {
        expect(RANCHES_TAKEN_TO_OPEN_TEXAS_PACIFIC).toBe(6)
    })
})
