import { HexOrientation } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { BoardMap, type MapDefinition } from '../data/boardMap.js'
import { hexIdAt, type HexId } from '../data/hexes.js'
import { RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import type { StartedRailroad, Track } from '../model/gameState.js'
import { FIXTURE_MAP } from '../testing/fixtureMap.js'
import {
    anyPlacementFits,
    hasRoomIn,
    isAdjacentToOwnTrack,
    legalPlacements,
    placementTest,
    type BuildPosition
} from './placement.js'

const board = new BoardMap(FIXTURE_MAP)

function started(id: RailroadId, ...takenOver: RailroadId[]): StartedRailroad {
    return { id, groups: [id, ...takenOver] }
}

function position(track: Track, railroads: StartedRailroad[]): BuildPosition {
    return { track, railroads }
}

// A straight line of normal hexes from Denver, long enough to lay a whole colour group.
function lineMap(length: number): MapDefinition {
    return {
        orientation: HexOrientation.Pointy,
        hexes: Array.from({ length }, (_, q) =>
            q === 0
                ? { id: hexIdAt({ q, r: 0 }), terrain: 'city', cityId: 'denver' }
                : { id: hexIdAt({ q, r: 0 }), terrain: 'normal' }
        ),
        impassable: []
    }
}

// Denver with a mountain pass and a difficult hex beside it; two more hexes, difficult then normal,
// run on from the difficult one. Pass first strands a point; difficult, difficult, normal spends all 5.
const FORK_MAP: MapDefinition = {
    orientation: HexOrientation.Pointy,
    hexes: [
        { id: 'hex.0.0', terrain: 'city', cityId: 'denver' },
        { id: 'hex.1.0', terrain: 'pass', name: 'Test Pass' },
        { id: 'hex.0.1', terrain: 'difficult' },
        { id: 'hex.0.2', terrain: 'difficult' },
        { id: 'hex.0.3', terrain: 'normal' }
    ],
    impassable: []
}

function lineTrack(cubes: number, railroadId: RailroadId): Track {
    return Object.fromEntries(
        Array.from({ length: cubes }, (_, q): [HexId, RailroadId[]] => [
            hexIdAt({ q, r: 0 }),
            [railroadId]
        ])
    )
}

describe('the placement test (build railroad track), refusals in order', () => {
    it('1. refuses a railroad that has not started, before anything else', () => {
        const purpleInDenver = position({ 'hex.0.0': ['railroad.purple'] }, [
            started('railroad.purple')
        ])
        expect(placementTest(board, purpleInDenver, 'railroad.blue', 'hex.3.0', 1)).toEqual({
            legal: false,
            reason: 'railroad-not-started'
        })
    })

    it('1. refuses a colour group taken over by another railroad: it builds as that railroad', () => {
        const large = position({ 'hex.0.0': ['railroad.purple'] }, [
            started('railroad.purple', 'railroad.green')
        ])
        expect(placementTest(board, large, 'railroad.green', 'hex.1.0', 5)).toEqual({
            legal: false,
            reason: 'railroad-not-started'
        })
        expect(placementTest(board, large, 'railroad.purple', 'hex.1.0', 5)).toEqual({
            legal: true,
            cost: 1
        })
    })

    it('2. refuses a railroad with no cubes left, before the cost', () => {
        const line = new BoardMap(lineMap(40))
        const full = position(lineTrack(32, 'railroad.red'), [started('railroad.red')])
        expect(placementTest(line, full, 'railroad.red', 'hex.32.0', 0)).toEqual({
            legal: false,
            reason: 'no-cubes-left'
        })
    })

    it('3. refuses a hex costing more than the points left, before the track in the hex', () => {
        const blocked = position(
            { 'hex.0.0': ['railroad.purple'], 'hex.1.0': ['railroad.purple'] },
            [started('railroad.purple')]
        )
        expect(placementTest(board, blocked, 'railroad.purple', 'hex.1.0', 0)).toEqual({
            legal: false,
            reason: 'cost-over-points-left'
        })
        expect(placementTest(board, blocked, 'railroad.purple', 'hex.2.0', 1)).toEqual({
            legal: false,
            reason: 'cost-over-points-left'
        })
    })

    it('4. refuses a hex the railroad is already in, before the room left', () => {
        const crowded = position(
            {
                'hex.0.0': ['railroad.purple', 'railroad.blue'],
                'hex.1.0': ['railroad.purple', 'railroad.blue']
            },
            [started('railroad.purple'), started('railroad.blue')]
        )
        expect(placementTest(board, crowded, 'railroad.purple', 'hex.1.0', 5)).toEqual({
            legal: false,
            reason: 'railroad-in-hex'
        })
    })

    it('5. refuses a full hex, before the connection', () => {
        const full = position(
            {
                'hex.0.0': ['railroad.purple', 'railroad.blue', 'railroad.red'],
                'hex.2.1': ['railroad.blue', 'railroad.red']
            },
            [started('railroad.purple'), started('railroad.blue'), started('railroad.red')]
        )
        expect(placementTest(board, full, 'railroad.purple', 'hex.2.1', 5)).toEqual({
            legal: false,
            reason: 'hex-full'
        })
    })

    it('6. refuses a hex not next to the railroad’s own track', () => {
        const purpleInDenver = position({ 'hex.0.0': ['railroad.purple'] }, [
            started('railroad.purple')
        ])
        expect(placementTest(board, purpleInDenver, 'railroad.purple', 'hex.2.2', 5)).toEqual({
            legal: false,
            reason: 'not-adjacent-to-own-track'
        })
    })

    it('passes a placement every clause allows, with its cost', () => {
        const purpleInDenver = position({ 'hex.0.0': ['railroad.purple'] }, [
            started('railroad.purple')
        ])
        expect(placementTest(board, purpleInDenver, 'railroad.purple', 'hex.0.1', 1)).toEqual({
            legal: true,
            cost: 1
        })
    })
})

describe('capacity (rules-interpretations: Capacity counts railroads)', () => {
    it('lets a mountain pass cost 4 and hold one railroad', () => {
        const toPass = position({ 'hex.2.0': ['railroad.purple', 'railroad.blue'] }, [
            started('railroad.purple'),
            started('railroad.blue')
        ])
        expect(placementTest(board, toPass, 'railroad.purple', 'hex.3.0', 3)).toEqual({
            legal: false,
            reason: 'cost-over-points-left'
        })
        expect(placementTest(board, toPass, 'railroad.purple', 'hex.3.0', 4)).toEqual({
            legal: true,
            cost: 4
        })
        const purpleOnPass = position(
            { ...toPass.track, 'hex.3.0': ['railroad.purple'] },
            toPass.railroads
        )
        expect(placementTest(board, purpleOnPass, 'railroad.blue', 'hex.3.0', 5)).toEqual({
            legal: false,
            reason: 'hex-full'
        })
    })

    it('lets a city hold three railroads, not four', () => {
        const three = position(
            {
                'hex.0.0': ['railroad.purple', 'railroad.blue', 'railroad.red'],
                'hex.1.0': ['railroad.green']
            },
            [
                started('railroad.purple'),
                started('railroad.blue'),
                started('railroad.red'),
                started('railroad.green')
            ]
        )
        expect(hasRoomIn(board, three.track, 'hex.0.0')).toBe(false)
        expect(placementTest(board, three, 'railroad.green', 'hex.0.0', 5)).toEqual({
            legal: false,
            reason: 'hex-full'
        })
        const two = position(
            { ...three.track, 'hex.0.0': ['railroad.purple', 'railroad.blue'] },
            three.railroads
        )
        expect(placementTest(board, two, 'railroad.green', 'hex.0.0', 5)).toEqual({
            legal: true,
            cost: 1
        })
    })

    it('lets a mine district hold three railroads, not four', () => {
        const three = position(
            {
                'hex.4.0': ['railroad.purple', 'railroad.blue', 'railroad.red'],
                'hex.3.1': ['railroad.green']
            },
            [
                started('railroad.purple'),
                started('railroad.blue'),
                started('railroad.red'),
                started('railroad.green')
            ]
        )
        expect(placementTest(board, three, 'railroad.green', 'hex.4.0', 5)).toEqual({
            legal: false,
            reason: 'hex-full'
        })
        const two = position(
            { ...three.track, 'hex.4.0': ['railroad.purple', 'railroad.blue'] },
            three.railroads
        )
        expect(placementTest(board, two, 'railroad.green', 'hex.4.0', 1)).toEqual({
            legal: true,
            cost: 1
        })
    })

    it('counts a large railroad once: with two colour groups it still takes one place', () => {
        const largeAndRed = position(
            {
                'hex.1.0': ['railroad.purple', 'railroad.blue'],
                'hex.0.1': ['railroad.red']
            },
            [
                started('railroad.purple', 'railroad.green', 'railroad.yellow'),
                started('railroad.red'),
                started('railroad.blue')
            ]
        )
        const withLarge = position(
            { ...largeAndRed.track, 'hex.0.0': ['railroad.purple', 'railroad.red'] },
            largeAndRed.railroads
        )
        expect(hasRoomIn(board, withLarge.track, 'hex.0.0')).toBe(true)
        expect(placementTest(board, withLarge, 'railroad.blue', 'hex.0.0', 1)).toEqual({
            legal: true,
            cost: 1
        })
        const normalWithLarge = position(
            { ...largeAndRed.track, 'hex.0.1': ['railroad.red', 'railroad.purple'] },
            largeAndRed.railroads
        )
        expect(hasRoomIn(board, normalWithLarge.track, 'hex.0.1')).toBe(false)
        expect(placementTest(board, normalWithLarge, 'railroad.blue', 'hex.0.1', 5)).toEqual({
            legal: false,
            reason: 'hex-full'
        })
    })
})

describe('connection (rules-interpretations: Connection by own track)', () => {
    it('never comes through another railroad’s cube', () => {
        const blueBeside = position(
            { 'hex.0.0': ['railroad.purple'], 'hex.0.1': ['railroad.blue'] },
            [started('railroad.purple'), started('railroad.blue')]
        )
        expect(isAdjacentToOwnTrack(board, blueBeside.track, 'railroad.purple', 'hex.0.2')).toBe(
            false
        )
        expect(placementTest(board, blueBeside, 'railroad.purple', 'hex.0.2', 5)).toEqual({
            legal: false,
            reason: 'not-adjacent-to-own-track'
        })
        expect(placementTest(board, blueBeside, 'railroad.blue', 'hex.0.2', 5)).toEqual({
            legal: true,
            cost: 1
        })
    })

    it('never crosses a red side', () => {
        const purpleWest = position({ 'hex.1.0': ['railroad.purple'] }, [
            started('railroad.purple')
        ])
        expect(isAdjacentToOwnTrack(board, purpleWest.track, 'railroad.purple', 'hex.1.1')).toBe(
            false
        )
        expect(placementTest(board, purpleWest, 'railroad.purple', 'hex.1.1', 5)).toEqual({
            legal: false,
            reason: 'not-adjacent-to-own-track'
        })
        expect(placementTest(board, purpleWest, 'railroad.purple', 'hex.0.1', 5)).toEqual({
            legal: true,
            cost: 1
        })
    })

    it('runs from any cube of a large railroad, whichever group it came from', () => {
        const large = position({ 'hex.0.0': ['railroad.purple'], 'hex.0.1': ['railroad.purple'] }, [
            started('railroad.purple', 'railroad.green')
        ])
        expect(placementTest(board, large, 'railroad.purple', 'hex.0.2', 5)).toEqual({
            legal: true,
            cost: 1
        })
    })
})

describe('legal placements (rules-interpretations: Placement by placement)', () => {
    const twoRailroads = position(
        { 'hex.0.0': ['railroad.purple'], 'hex.-1.2': ['railroad.red'] },
        [started('railroad.red'), started('railroad.purple')]
    )

    it('lists every placement that fits the points left, with its cost, by railroad then reading order', () => {
        expect(legalPlacements(board, twoRailroads, 5)).toEqual([
            { railroadId: 'railroad.purple', hexId: 'hex.1.0', cost: 1 },
            { railroadId: 'railroad.purple', hexId: 'hex.0.1', cost: 1 },
            { railroadId: 'railroad.red', hexId: 'hex.0.1', cost: 1 },
            { railroadId: 'railroad.red', hexId: 'hex.0.2', cost: 1 }
        ])
    })

    it('drops placements that cost more than the points left', () => {
        const atDifficult = position({ 'hex.1.0': ['railroad.purple'] }, [
            started('railroad.purple')
        ])
        expect(legalPlacements(board, atDifficult, 2)).toEqual([
            { railroadId: 'railroad.purple', hexId: 'hex.0.0', cost: 1 },
            { railroadId: 'railroad.purple', hexId: 'hex.2.0', cost: 2 },
            { railroadId: 'railroad.purple', hexId: 'hex.0.1', cost: 1 }
        ])
        expect(legalPlacements(board, atDifficult, 1)).toEqual([
            { railroadId: 'railroad.purple', hexId: 'hex.0.0', cost: 1 },
            { railroadId: 'railroad.purple', hexId: 'hex.0.1', cost: 1 }
        ])
    })

    it('agrees with the placement test on every railroad and hex', () => {
        for (const pointsLeft of [0, 1, 2, 4, 5]) {
            const listed = legalPlacements(board, twoRailroads, pointsLeft)
            for (const railroadId of RAILROAD_IDS) {
                for (const hex of board.hexes) {
                    const verdict = placementTest(
                        board,
                        twoRailroads,
                        railroadId,
                        hex.id,
                        pointsLeft
                    )
                    const inList = listed.some(
                        (placement) =>
                            placement.railroadId === railroadId && placement.hexId === hex.id
                    )
                    expect(inList).toBe(verdict.legal)
                }
            }
        }
    })

    it('looks only at the next placement, not whether the rest of the points can be spent', () => {
        const fork = new BoardMap(FORK_MAP)
        const inDenver = position({ 'hex.0.0': ['railroad.purple'] }, [started('railroad.purple')])
        expect(placementTest(fork, inDenver, 'railroad.purple', 'hex.1.0', 5)).toEqual({
            legal: true,
            cost: 4
        })
        const afterPass = position(
            { ...inDenver.track, 'hex.1.0': ['railroad.purple'] },
            inDenver.railroads
        )
        expect(anyPlacementFits(fork, afterPass, 1)).toBe(false)

        const afterDifficult = position(
            { ...inDenver.track, 'hex.0.1': ['railroad.purple'] },
            inDenver.railroads
        )
        expect(placementTest(fork, afterDifficult, 'railroad.purple', 'hex.0.2', 3)).toEqual({
            legal: true,
            cost: 2
        })
        const afterTwoDifficult = position(
            { ...afterDifficult.track, 'hex.0.2': ['railroad.purple'] },
            inDenver.railroads
        )
        expect(legalPlacements(fork, afterTwoDifficult, 1)).toEqual([
            { railroadId: 'railroad.purple', hexId: 'hex.0.3', cost: 1 }
        ])
    })
})

describe('whether any placement fits (a Build ends when none does)', () => {
    const fork = new BoardMap(FORK_MAP)
    const inDenver = position({ 'hex.0.0': ['railroad.purple'] }, [started('railroad.purple')])

    it('is true while one placement fits the points left', () => {
        expect(anyPlacementFits(fork, inDenver, 2)).toBe(true)
        expect(anyPlacementFits(board, inDenver, 1)).toBe(true)
    })

    it('is false when every placement next to the track costs more than the points left', () => {
        expect(anyPlacementFits(fork, inDenver, 1)).toBe(false)
    })

    it('is false with no points left', () => {
        expect(anyPlacementFits(board, inDenver, 0)).toBe(false)
    })

    it('is false with no railroad started', () => {
        expect(anyPlacementFits(board, position({}, []), 5)).toBe(false)
    })
})
