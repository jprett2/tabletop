import { describe, expect, it } from 'vitest'
import type { CityId } from '../data/ids.js'
import type { RailroadStates } from '../model/gameState.js'
import { FIXTURE_BOARD, fixtureHexId as hex } from '../testing/fixtureMap.js'
import { chartered } from '../testing/fixtures.js'
import { makeAvailable, railroadsMadeAvailable } from './availability.js'
import { useFixtureBoard } from '../testing/specBoard.js'

useFixtureBoard()

const board = FIXTURE_BOARD
const city = (cityId: CityId) => board.cityHexId(cityId)

const railroads: RailroadStates = {
    'south-gmo': chartered('red', 'south-mobile'),
    'south-sc': chartered('blue', 'south-charleston'),
    'south-mc': chartered('blue', 'south-memphis'),
    'south-vt': { status: 'unavailable' },
    'south-mw': { status: 'unavailable' },
    'south-wp': { status: 'unavailable' }
}

describe('making railroads available (rules-interpretations: Availability at once)', () => {
    it('makes a railroad available when another railroad builds into one of its start cities', () => {
        expect(railroadsMadeAvailable(board, railroads, city('south-montgomery'))).toEqual([
            'south-wp'
        ])
    })

    it('makes a railroad available whatever the colour of the cube’s railroad, one it shares with another railroad included', () => {
        // Memphis & Charleston shares blue with South Carolina and builds into Lynchburg.
        expect(railroadsMadeAvailable(board, railroads, city('south-lynchburg'))).toEqual([
            'south-vt'
        ])
    })

    it('makes every unavailable railroad starting in the city available at once', () => {
        expect(railroadsMadeAvailable(board, railroads, city('south-atlanta'))).toEqual([
            'south-mw',
            'south-wp'
        ])
    })

    it('makes nothing available from a rural hex, a city where no unavailable railroad starts, or a railroad already available', () => {
        expect(railroadsMadeAvailable(board, railroads, hex(1, 3))).toEqual([])
        expect(railroadsMadeAvailable(board, railroads, city('south-columbus'))).toEqual([])
        const wpAvailable: RailroadStates = { ...railroads, 'south-wp': { status: 'available' } }
        expect(railroadsMadeAvailable(board, wpAvailable, city('south-montgomery'))).toEqual([])
    })

    it('sets the railroads available, leaving the others as they were', () => {
        expect(makeAvailable(railroads, ['south-mw', 'south-wp'])).toEqual({
            ...railroads,
            'south-mw': { status: 'available' },
            'south-wp': { status: 'available' }
        })
    })
})
