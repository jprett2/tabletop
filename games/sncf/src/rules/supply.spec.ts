import { describe, expect, it, vi } from 'vitest'
import type { Track } from '../model/gameState.js'
import { buildState } from '../testing/fixtures.js'
import { boxOf, emptyBoxCount, hasSupply } from './supply.js'
import {
    hasTrack,
    hasTrackIn,
    railroadsIn,
    startedRailroads,
    trackCount,
    trackHexesOf,
    trackWith
} from './track.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

const TRACK: Track = {
    'hex.fr.2-2': ['railroad.red', 'railroad.blue'],
    'hex.fr.2-0': ['railroad.red'],
    'hex.fr.3-3': ['railroad.green']
}

describe('boxes (rules-interpretations: Public counts are stored)', () => {
    it('reads a railroad’s box count from the stored boxes, not from anyone’s holdings', () => {
        const state = buildState({
            shares: { dana: { 'railroad.red': 4 } },
            boxes: { 'railroad.red': 7 }
        })
        expect(boxOf(state, 'railroad.red')).toBe(7)
        expect(boxOf(state, 'railroad.blue')).toBe(32)
    })

    it('has supply while the box holds a cube (Build Railroad Track, Sell and Buy Stock)', () => {
        const state = buildState({ boxes: { 'railroad.red': 1, 'railroad.blue': 0 } })
        expect(hasSupply(state, 'railroad.red')).toBe(true)
        expect(hasSupply(state, 'railroad.blue')).toBe(false)
    })

    it('counts the empty boxes (End of the Game)', () => {
        const state = buildState({
            boxes: { 'railroad.red': 0, 'railroad.blue': 0, 'railroad.black': 0 }
        })
        expect(emptyBoxCount(state)).toBe(3)
        expect(emptyBoxCount(buildState())).toBe(0)
    })
})

describe('track (Build Railroad Track)', () => {
    it('lists the railroads in a hex, in placement order, and none in an empty hex', () => {
        expect(railroadsIn(TRACK, 'hex.fr.2-2')).toEqual(['railroad.red', 'railroad.blue'])
        expect(railroadsIn(TRACK, 'hex.fr.0-0')).toEqual([])
    })

    it('counts a railroad’s cubes on the map and lists its hexes', () => {
        expect(trackCount(TRACK, 'railroad.red')).toBe(2)
        expect(trackCount(TRACK, 'railroad.purple')).toBe(0)
        expect(trackHexesOf(TRACK, 'railroad.red')).toEqual(['hex.fr.2-2', 'hex.fr.2-0'])
    })

    it('knows whether a railroad has track, and track in a hex', () => {
        expect(hasTrack(TRACK, 'railroad.green')).toBe(true)
        expect(hasTrack(TRACK, 'railroad.yellow')).toBe(false)
        expect(hasTrackIn(TRACK, 'hex.fr.2-2', 'railroad.blue')).toBe(true)
        expect(hasTrackIn(TRACK, 'hex.fr.2-0', 'railroad.blue')).toBe(false)
    })

    it('lists the started railroads, those with track, in railroad order (Germany)', () => {
        expect(startedRailroads(TRACK)).toEqual(['railroad.red', 'railroad.blue', 'railroad.green'])
        expect(startedRailroads({})).toEqual([])
    })

    it('adds a railroad’s cube to a hex after those already there', () => {
        expect(trackWith(TRACK, { hexId: 'hex.fr.3-3', railroadId: 'railroad.red' })).toEqual({
            ...TRACK,
            'hex.fr.3-3': ['railroad.green', 'railroad.red']
        })
        expect(trackWith({}, { hexId: 'hex.fr.0-0', railroadId: 'railroad.red' })).toEqual({
            'hex.fr.0-0': ['railroad.red']
        })
    })
})
