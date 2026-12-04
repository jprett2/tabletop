import { describe, expect, it } from 'vitest'
import type { StartedRailroad, Track } from '../model/gameState.js'
import { cubesLeft, startedRailroad } from './supply.js'
import { hasTrackIn, railroadsIn, trackCount, trackWith } from './track.js'

const track: Track = {
    'hex.0.0': ['railroad.purple', 'railroad.red'],
    'hex.1.0': ['railroad.purple'],
    'hex.0.1': ['railroad.red']
}

describe('track', () => {
    it('lists the railroads in a hex in placement order, none in an empty hex', () => {
        expect(railroadsIn(track, 'hex.0.0')).toEqual(['railroad.purple', 'railroad.red'])
        expect(railroadsIn(track, 'hex.5.5')).toEqual([])
    })

    it('counts a railroad’s cubes, one per hex', () => {
        expect(trackCount(track, 'railroad.purple')).toBe(2)
        expect(trackCount(track, 'railroad.blue')).toBe(0)
        expect(hasTrackIn(track, 'hex.0.1', 'railroad.red')).toBe(true)
        expect(hasTrackIn(track, 'hex.0.1', 'railroad.purple')).toBe(false)
    })

    it('adds a cube without changing the track it was given', () => {
        const after = trackWith(track, { hexId: 'hex.0.1', railroadId: 'railroad.purple' })
        expect(after['hex.0.1']).toEqual(['railroad.red', 'railroad.purple'])
        expect(track['hex.0.1']).toEqual(['railroad.red'])
        expect(trackWith({}, { hexId: 'hex.2.2', railroadId: 'railroad.blue' })).toEqual({
            'hex.2.2': ['railroad.blue']
        })
    })
})

describe('cubes left (components: 32 cubes a colour group)', () => {
    it('are 32 less the railroad’s cubes on the board, its starting cube included', () => {
        expect(cubesLeft(track, { id: 'railroad.purple', groups: ['railroad.purple'] })).toBe(30)
    })

    it('count every colour group a large railroad holds', () => {
        expect(
            cubesLeft(track, {
                id: 'railroad.purple',
                groups: ['railroad.purple', 'railroad.green', 'railroad.yellow']
            })
        ).toBe(94)
    })

    it('finds a started railroad by its id, not by a group it took over', () => {
        const railroads: StartedRailroad[] = [
            { id: 'railroad.purple', groups: ['railroad.purple', 'railroad.green'] }
        ]
        expect(startedRailroad(railroads, 'railroad.purple')).toBe(railroads[0])
        expect(startedRailroad(railroads, 'railroad.green')).toBeUndefined()
    })
})
