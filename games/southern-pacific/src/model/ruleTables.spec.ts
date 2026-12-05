import { describe, expect, it } from 'vitest'
import { Color } from '@tabletop/common'
import { RailroadId } from '../maps/types.js'
import {
    BUILDS_PER_OPERATION,
    BUYS_PER_OPERATION,
    SHARES_PER_RAILROAD,
    TRACK_CUBES_PER_RAILROAD,
    cityValue,
    startingCash
} from './economy.js'
import { RAILROAD_ORDER, railroadDefinition } from './railroads.js'
import { LINK_COST } from './track.js'

describe('the railroads', () => {
    it('are the six railroads in Railroad Order: SP, T&P, MP, MKT, SLSF, GH&H', () => {
        expect(RAILROAD_ORDER).toEqual([
            RailroadId.SP,
            RailroadId.TP,
            RailroadId.MP,
            RailroadId.MKT,
            RailroadId.SLSF,
            RailroadId.GHH
        ])
        expect(RAILROAD_ORDER.map((id) => railroadDefinition(id).shortName)).toEqual([
            'SP',
            'T&P',
            'MP',
            'MKT',
            'SLSF',
            'GH&H'
        ])
    })

    it('each have a full name and a colour no other railroad shares', () => {
        expect(RAILROAD_ORDER.map((id) => railroadDefinition(id).name)).toEqual([
            'Southern Pacific',
            'Texas & Pacific',
            'Missouri Pacific',
            'Missouri–Kansas–Texas',
            'St. Louis–San Francisco',
            'Galveston, Houston & Henderson'
        ])
        const colors = RAILROAD_ORDER.map((id) => railroadDefinition(id).color)
        expect(colors).toEqual([
            Color.Purple,
            Color.Black,
            Color.Blue,
            Color.Green,
            Color.Red,
            Color.Orange
        ])
        expect(new Set(colors).size).toBe(RAILROAD_ORDER.length)
    })

    it('each have five shares, one of them the President’s, so thirty shares in all', () => {
        expect(SHARES_PER_RAILROAD).toBe(5)
        expect(SHARES_PER_RAILROAD * RAILROAD_ORDER.length).toBe(30)
    })

    it('each have fifteen track cubes: the sixteenth cube marks income and is never placed (rules interpretations: track cubes)', () => {
        expect(TRACK_CUBES_PER_RAILROAD).toBe(15)
    })
})

describe('setup values', () => {
    it('give each player $33 with three players, $25 with four and $20 with five', () => {
        expect(startingCash(3)).toBe(33)
        expect(startingCash(4)).toBe(25)
        expect(startingCash(5)).toBe(20)
    })

    it('have no starting cash for a player count the game does not seat', () => {
        expect(() => startingCash(2)).toThrow()
        expect(() => startingCash(6)).toThrow()
    })
})

describe('track and operating limits', () => {
    it('charge $5 to build a link', () => {
        expect(LINK_COST).toBe(5)
    })

    it('allow up to three built and three bought links in one operation, counted separately', () => {
        expect(BUILDS_PER_OPERATION).toBe(3)
        expect(BUYS_PER_OPERATION).toBe(3)
    })
})

describe('city value by how many railroads reach the city', () => {
    it('is $3 for one railroad, $2 for two and $1 for three or more', () => {
        expect(cityValue(1)).toBe(3)
        expect(cityValue(2)).toBe(2)
        expect(cityValue(3)).toBe(1)
        expect(cityValue(4)).toBe(1)
        expect(cityValue(6)).toBe(1)
    })

    it('is nothing when no railroad reaches the city', () => {
        expect(cityValue(0)).toBe(0)
    })
})
