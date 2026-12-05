import { describe, expect, it } from 'vitest'
import { CUBE_COST } from '../data/building.js'
import type { HexId } from '../data/hexes.js'
import type { CityId } from '../data/ids.js'
import type { BoardPosition } from '../model/gameState.js'
import { FIXTURE_BOARD, fixtureHexId as hex } from '../testing/fixtureMap.js'
import { boardPosition, chartered } from '../testing/fixtures.js'
import { placementTest } from './placement.js'
import { trackWith } from './track.js'
import { connectedColours, cubeVp, cubeVpTotal } from './victoryPoints.js'
import { useFixtureBoard } from '../testing/specBoard.js'

useFixtureBoard()

const board = FIXTURE_BOARD
const city = (cityId: CityId) => board.cityHexId(cityId)

describe('the rulebook’s West Point example (rules-interpretations: Colour victory points, Charter bonus)', () => {
    // West Point, chartered for $16, takes blue; Atlanta already holds blue, so it starts in
    // Montgomery, which holds red. Macon holds red, green and yellow.
    const start = boardPosition(
        {
            'south-wp': chartered('blue', 'south-montgomery'),
            'south-gmo': chartered('red'),
            'south-sc': chartered('red'),
            'south-cen': chartered('green'),
            'south-ww': chartered('yellow'),
            'south-mc': chartered('blue')
        },
        {
            [city('south-montgomery')]: ['south-gmo'],
            [city('south-macon')]: ['south-sc', 'south-cen', 'south-ww'],
            [city('south-atlanta')]: ['south-mc']
        }
    )
    const route: HexId[] = [
        city('south-montgomery'),
        hex(1, 3),
        hex(2, 3),
        city('south-macon'),
        city('south-columbus')
    ]

    function build() {
        let position: BoardPosition = start
        let treasury = 16
        return route.map((hexId) => {
            const verdict = placementTest(board, position, 'south-wp', hexId, {
                moneyLeft: treasury,
                charter: true
            })
            const vp = cubeVp(board, position, 'south-wp', hexId, { charter: true })
            position = {
                ...position,
                track: trackWith(position.track, { hexId, railroadId: 'south-wp' })
            }
            treasury -= CUBE_COST
            return { verdict, vp, treasury }
        })
    }

    it('places all five cubes legally, $1 left for the bank', () => {
        const cubes = build()
        expect(cubes.map(({ verdict }) => verdict)).toEqual(route.map(() => ({ legal: true })))
        expect(cubes.at(-1)?.treasury).toBe(1)
    })

    it('scores each cube as the example does', () => {
        expect(build().map(({ vp }) => vp)).toEqual([
            { city: 1, colours: ['red'], charterBonus: 0 },
            { city: 0, colours: [], charterBonus: 0 },
            { city: 0, colours: [], charterBonus: 0 },
            { city: 1, colours: ['green', 'yellow'], charterBonus: 1 },
            { city: 1, colours: [], charterBonus: 0 }
        ])
    })

    it('scores 7 VP in all: 3 for cities, 1 for the charter, 3 for red, green and yellow', () => {
        const scored = build().map(({ vp }) => vp)
        expect(scored.reduce((total, vp) => total + cubeVpTotal(vp), 0)).toBe(7)
        expect(scored.reduce((total, vp) => total + vp.city, 0)).toBe(3)
        expect(scored.reduce((total, vp) => total + vp.charterBonus, 0)).toBe(1)
        expect(scored.flatMap((vp) => vp.colours)).toEqual(['red', 'green', 'yellow'])
    })
})

describe('victory points per cube', () => {
    it('scores 2 for a cube in the 2 VP city (rules-interpretations: City victory points)', () => {
        const position = boardPosition(
            { 'south-mw': chartered('purple', 'south-macon') },
            {
                [city('south-macon')]: ['south-mw'],
                [hex(3, 2)]: ['south-mw'],
                [hex(3, 1)]: ['south-mw']
            }
        )
        expect(
            cubeVp(board, position, 'south-mw', city('south-atlanta'), { charter: false })
        ).toEqual({ city: 2, colours: [], charterBonus: 0 })
    })

    it('scores the home city’s cube', () => {
        const position = boardPosition({ 'south-sc': chartered('green', 'south-charleston') })
        expect(
            cubeVp(board, position, 'south-sc', city('south-charleston'), { charter: true })
        ).toEqual({ city: 1, colours: [], charterBonus: 0 })
    })

    it('adds the "+1" railroad’s extra point to the charter bonus', () => {
        const position = boardPosition(
            { 'south-gmo': chartered('red', 'south-mobile') },
            { [city('south-mobile')]: ['south-gmo'] }
        )
        expect(
            cubeVp(board, position, 'south-gmo', city('south-new-orleans'), { charter: true })
        ).toEqual({ city: 1, colours: [], charterBonus: 2 })
    })

    it('pays no charter bonus outside a charter build', () => {
        const position = boardPosition(
            { 'south-gmo': chartered('red', 'south-mobile') },
            { [city('south-mobile')]: ['south-gmo'] }
        )
        expect(
            cubeVp(board, position, 'south-gmo', city('south-new-orleans'), { charter: false })
        ).toEqual({ city: 1, colours: [], charterBonus: 0 })
    })

    it('pays the charter bonus once, at the second city', () => {
        const position = boardPosition(
            { 'south-gmo': chartered('red', 'south-mobile') },
            {
                [city('south-mobile')]: ['south-gmo'],
                [city('south-new-orleans')]: ['south-gmo'],
                [hex(0, 4)]: ['south-gmo']
            }
        )
        expect(
            cubeVp(board, position, 'south-gmo', city('south-montgomery'), { charter: true })
        ).toEqual({ city: 1, colours: [], charterBonus: 0 })
    })
})

describe('connected colours (rules-interpretations: Colour victory points)', () => {
    it('are the other colours in the hexes the railroad occupies, its own colour excluded', () => {
        const position = boardPosition(
            {
                'south-gmo': chartered('red', 'south-mobile'),
                'south-noj': chartered('green', 'south-new-orleans'),
                'south-cen': chartered('yellow')
            },
            {
                [city('south-mobile')]: ['south-gmo'],
                [city('south-new-orleans')]: ['south-noj', 'south-gmo', 'south-cen']
            }
        )
        expect(connectedColours(position, 'south-gmo')).toEqual(['green', 'yellow'])
        expect(connectedColours(position, 'south-noj')).toEqual(['yellow', 'red'])
    })

    it('connect a railroad to a colour another railroad brings into its city, so it scores that colour no more', () => {
        // New Orleans & Jackson, green, has built into Mobile, Gulf, Mobile & Ohio's home.
        const position = boardPosition(
            {
                'south-gmo': chartered('red', 'south-mobile'),
                'south-noj': chartered('green', 'south-new-orleans')
            },
            {
                [city('south-mobile')]: ['south-gmo', 'south-noj'],
                [city('south-new-orleans')]: ['south-noj']
            }
        )
        expect(connectedColours(position, 'south-gmo')).toEqual(['green'])
        expect(
            cubeVp(board, position, 'south-gmo', city('south-new-orleans'), { charter: false })
        ).toEqual({ city: 1, colours: [], charterBonus: 0 })
    })
})
