import { describe, expect, it } from 'vitest'
import { RAILROAD_COLOURS } from '../data/colours.js'
import { fixtureHexId as hex } from '../testing/fixtureMap.js'
import { boardPosition, chartered } from '../testing/fixtures.js'
import { coloursOnTheMap, cubesLeft } from './supply.js'
import { useFixtureBoard } from '../testing/specBoard.js'

useFixtureBoard()

describe('the cube supply (rules-interpretations: Supply counts the Charter cube)', () => {
    it('starts full: 32 green, 26 yellow, 20 red, 16 blue, 12 black, 6 purple', () => {
        const empty = boardPosition({})
        expect(RAILROAD_COLOURS.map((colour) => cubesLeft(empty, colour))).toEqual([
            32, 26, 20, 16, 12, 6
        ])
    })

    it('is shared by every railroad of a colour, and counts the cube on each Charter share', () => {
        const position = boardPosition(
            {
                'south-gmo': chartered('red', 'south-mobile'),
                'south-sc': chartered('red', 'south-charleston'),
                'south-vt': { status: 'available' }
            },
            {
                [hex(1, 5)]: ['south-gmo'],
                [hex(2, 5)]: ['south-gmo'],
                [hex(6, 3)]: ['south-sc']
            }
        )
        // Three red cubes on the map and two on the Charter shares.
        expect(cubesLeft(position, 'red')).toBe(15)
        expect(cubesLeft(position, 'green')).toBe(32)
    })

    it('counts a chartered railroad’s Charter cube before it places any track', () => {
        expect(cubesLeft(boardPosition({ 'south-wp': chartered('blue') }), 'blue')).toBe(15)
    })

    it('lists the colours on the map, not those only on Charter shares', () => {
        const position = boardPosition(
            {
                'south-gmo': chartered('red', 'south-mobile'),
                'south-wp': chartered('blue'),
                'south-cen': chartered('yellow', 'south-savannah')
            },
            { [hex(1, 5)]: ['south-gmo'], [hex(5, 4)]: ['south-cen'] }
        )
        expect(coloursOnTheMap(position)).toEqual(['yellow', 'red'])
    })
})
