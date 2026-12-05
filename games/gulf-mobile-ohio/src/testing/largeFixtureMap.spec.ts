import { describe, expect, it } from 'vitest'
import { BOARD_MAPS } from '../data/boardMaps.js'
import { MAP_RULES } from '../data/maps.js'
import { LARGE_FIXTURE_BOARD } from './largeFixtureMap.js'

const board = LARGE_FIXTURE_BOARD

describe('the large test board', () => {
    it('lays 150 hexes in 15 staggered columns of 10: 28 cities, 16 mountains, the rest rural', () => {
        expect(board.hexes).toHaveLength(150)
        const count = (kind: string) => board.hexes.filter((hex) => hex.kind === kind).length
        expect([count('city'), count('mountain'), count('rural')]).toEqual([28, 16, 106])
        expect(board.cities).toHaveLength(28)
        for (const city of board.cities) {
            expect(board.cityHexId(city.id)).toBeDefined()
        }
    })

    it('has one city scoring two victory points, and four cities where no railroad starts', () => {
        expect(board.cities.filter((city) => city.twoVp)).toHaveLength(1)
        const withoutStart = board.cities.filter(
            (city) => board.railroadsStartingIn(city.id).length === 0
        )
        expect(withoutStart.map((city) => city.name)).toEqual([
            'City 04',
            'City 10',
            'City 21',
            'City 28'
        ])
    })

    it('runs 20 railroads: 8 starting, one home each, the rest with two start cities, a few adding a point', () => {
        expect(board.railroads).toHaveLength(20)
        const starting = board.railroads.filter((railroad) => railroad.starting)
        expect(starting).toHaveLength(8)
        for (const railroad of board.railroads) {
            expect(railroad.startCityIds).toHaveLength(railroad.starting ? 1 : 2)
        }
        expect(board.railroads.filter((railroad) => railroad.plusOne)).toHaveLength(5)
    })

    it('starts the Southern US’s forced first charter among its starting railroads', () => {
        const forced = MAP_RULES.south.forcedFirstCharter
        expect(forced).toBeDefined()
        expect(starting(forced)).toBe(true)
    })

    it('names its cities and railroads plainly as inventions, and is no game map', () => {
        for (const city of board.cities) {
            expect(city.name).toMatch(/^City \d\d$/)
        }
        for (const railroad of board.railroads) {
            expect(railroad.name).toMatch(/^Line [A-T]$/)
            expect(railroad.abbreviation).toMatch(/^[A-T]$/)
        }
        expect(Object.values(BOARD_MAPS)).not.toContain(board)
    })
})

function starting(railroadId: string | undefined): boolean {
    return board.railroads.some((railroad) => railroad.id === railroadId && railroad.starting)
}
