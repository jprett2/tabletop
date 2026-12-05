import { addAxial, FlatHexDirection, FlatNeighborOffsets, HexOrientation } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { BoardMap, type Hex } from './boardMap.js'
import { CITY_IDS, COLORADO_MAP, coloradoBoard, DISTRICT_IDS } from './coloradoMap.js'
import { hexCoordinates, hexIdAt, neighbourCellIds, type HexId } from './hexes.js'
import { TERRAIN_KINDS } from './terrain.js'

const board = coloradoBoard()

function countBy<T>(items: readonly T[], keyOf: (item: T) => string): Record<string, number> {
    const counts: Record<string, number> = {}
    for (const item of items) {
        const key = keyOf(item)
        counts[key] = (counts[key] ?? 0) + 1
    }
    return counts
}

function cellBeside(hexId: HexId, direction: FlatHexDirection): HexId {
    return hexIdAt(addAxial(hexCoordinates(hexId), FlatNeighborOffsets[direction]))
}

function isParted(a: HexId, b: HexId): boolean {
    return COLORADO_MAP.impassable.some(
        ([first, second]) => (first === a && second === b) || (first === b && second === a)
    )
}

function reachableFrom(start: HexId): Set<HexId> {
    const reached = new Set<HexId>([start])
    const frontier = [start]
    for (let hexId = frontier.pop(); hexId !== undefined; hexId = frontier.pop()) {
        for (const next of board.adjacentHexIds(hexId)) {
            if (!reached.has(next)) {
                reached.add(next)
                frontier.push(next)
            }
        }
    }
    return reached
}

function passNames(hexes: readonly Hex[]): string[] {
    return hexes.flatMap((hex) => (hex.terrain === 'pass' ? [hex.name] : []))
}

describe('the Colorado map, transcribed from the printed board', () => {
    it('lays out 273 flat hexes: 206 normal, 37 difficult, 16 passes, 4 cities and 10 districts', () => {
        expect(COLORADO_MAP.orientation).toBe(HexOrientation.Flat)
        expect(board.hexes).toHaveLength(273)
        const byTerrain = countBy(board.hexes, (hex) => hex.terrain)
        expect(Object.keys(byTerrain).toSorted()).toEqual([...TERRAIN_KINDS].toSorted())
        expect(byTerrain).toEqual({ normal: 206, difficult: 37, pass: 16, city: 4, district: 10 })
    })

    it('places each of the 4 cities and 10 districts in exactly one hex', () => {
        const cities = board.hexes.flatMap((hex) => (hex.terrain === 'city' ? [hex.cityId] : []))
        const districts = board.hexes.flatMap((hex) =>
            hex.terrain === 'district' ? [hex.districtId] : []
        )
        expect(cities.toSorted()).toEqual([...CITY_IDS].toSorted())
        expect(districts.toSorted()).toEqual([...DISTRICT_IDS].toSorted())
    })

    it('names each of its 16 passes, no name twice', () => {
        const names = passNames(board.hexes)
        expect(names).toHaveLength(16)
        expect(new Set(names).size).toBe(16)
        expect(names.every((name) => name.trim().length > 0)).toBe(true)
    })

    it('lists 32 red sides, each between two hexes on the map that share a side', () => {
        expect(COLORADO_MAP.impassable).toHaveLength(32)
        const sides = COLORADO_MAP.impassable.map((pair) => [...pair].toSorted().join('|'))
        expect(new Set(sides).size).toBe(32)
        for (const [a, b] of COLORADO_MAP.impassable) {
            expect(board.hasHex(a) && board.hasHex(b)).toBe(true)
            expect(neighbourCellIds(HexOrientation.Flat, a)).toContain(b)
            expect(board.adjacentHexIds(a)).not.toContain(b)
            expect(board.adjacentHexIds(b)).not.toContain(a)
        }
        // The board refuses a red side between hexes that share none, so the table passed that check.
        expect(
            () =>
                new BoardMap({
                    ...COLORADO_MAP,
                    impassable: [...COLORADO_MAP.impassable, ['hex.25.1', 'hex.27.22']]
                })
        ).toThrow(/share no side/)
    })

    it('is one connected piece once the red sides are removed', () => {
        const [first] = board.hexes
        expect(first).toBeDefined()
        expect(reachableFrom(first?.id ?? 'hex.0.0').size).toBe(273)
    })

    it('puts Denver, Trinidad, Leadville, Telluride and Cripple Creek where the board prints them', () => {
        expect(board.cityHexId('denver')).toBe('hex.25.1')
        expect(board.cityHexId('trinidad')).toBe('hex.27.22')
        expect(board.districtHexId('leadville')).toBe('hex.15.10')
        expect(board.districtHexId('telluride')).toBe('hex.3.27')
        expect(board.districtHexId('cripple-creek')).toBe('hex.22.11')
    })

    it('parts Telluride from Ouray by a red side', () => {
        expect(board.districtHexId('ouray')).toBe('hex.4.26')
        expect(neighbourCellIds(HexOrientation.Flat, 'hex.3.27')).toContain('hex.4.26')
        expect(isParted('hex.3.27', 'hex.4.26')).toBe(true)
        expect(board.adjacentHexIds('hex.3.27')).not.toContain('hex.4.26')
    })

    it('opens Cripple Creek only to the difficult hex north-east and the normal hex south-east', () => {
        const cripple: HexId = 'hex.22.11'
        const northEast = cellBeside(cripple, FlatHexDirection.Northeast)
        const southEast = cellBeside(cripple, FlatHexDirection.Southeast)
        expect([northEast, southEast]).toEqual(['hex.23.10', 'hex.23.11'])
        expect(board.terrain(northEast)).toBe('difficult')
        expect(board.terrain(southEast)).toBe('normal')
        expect(board.adjacentHexIds(cripple).toSorted()).toEqual([northEast, southEast])
        for (const direction of [
            FlatHexDirection.North,
            FlatHexDirection.Northwest,
            FlatHexDirection.South
        ]) {
            const side = cellBeside(cripple, direction)
            expect(board.hasHex(side)).toBe(true)
            expect(isParted(cripple, side)).toBe(true)
        }
        expect(board.hasHex(cellBeside(cripple, FlatHexDirection.Southwest))).toBe(false)
    })
})
