import { describe, expect, it } from 'vitest'
import type { CityId } from '../data/ids.js'
import type { BoardPosition } from '../model/gameState.js'
import { FIXTURE_BOARD, fixtureHexId as hex } from '../testing/fixtureMap.js'
import { boardPosition, chartered } from '../testing/fixtures.js'
import {
    cubesToSecondCity,
    hasLegalPlacement,
    homeCandidates,
    legalPlacements,
    placementTest
} from './placement.js'
import { useFixtureBoard } from '../testing/specBoard.js'

useFixtureBoard()

const board = FIXTURE_BOARD
const city = (cityId: CityId) => board.cityHexId(cityId)
const open = { moneyLeft: 30, charter: false }

// Gulf, Mobile & Ohio, red, at home in Mobile.
const gmoAtMobile = boardPosition(
    { 'south-gmo': chartered('red', 'south-mobile') },
    { [city('south-mobile')]: ['south-gmo'] }
)

describe('placement: the clauses in order, the first that fails named', () => {
    it('allows a cube next to the railroad’s own track in an empty rural hex', () => {
        expect(placementTest(board, gmoAtMobile, 'south-gmo', hex(2, 5), open)).toEqual({
            legal: true
        })
    })

    it('1. refuses a mountain hex (rulebook: Building)', () => {
        expect(placementTest(board, gmoAtMobile, 'south-gmo', hex(1, 4), open)).toEqual({
            legal: false,
            reason: 'mountain'
        })
    })

    it('2. refuses a hex where the railroad already has a cube (rules-interpretations: One cube per railroad per hex)', () => {
        expect(placementTest(board, gmoAtMobile, 'south-gmo', city('south-mobile'), open)).toEqual({
            legal: false,
            reason: 'railroad-in-hex'
        })
    })

    it('3. refuses a rural hex that already holds a cube, and lets a city hold several railroads (rulebook: Building)', () => {
        const position = boardPosition(
            {
                ...gmoAtMobile.railroads,
                'south-cen': chartered('yellow'),
                'south-noj': chartered('green')
            },
            {
                ...gmoAtMobile.track,
                [hex(2, 5)]: ['south-cen'],
                [city('south-new-orleans')]: ['south-noj']
            }
        )
        expect(placementTest(board, position, 'south-gmo', hex(2, 5), open)).toEqual({
            legal: false,
            reason: 'rural-hex-taken'
        })
        expect(
            placementTest(board, position, 'south-gmo', city('south-new-orleans'), open)
        ).toEqual({ legal: true })
    })

    it('4. refuses a hex holding, or next to a hex holding, another railroad’s cube of the same colour (rules-interpretations: Same-colour exclusion)', () => {
        const nextDoor = boardPosition(
            { ...gmoAtMobile.railroads, 'south-sc': chartered('red') },
            { ...gmoAtMobile.track, [hex(3, 5)]: ['south-sc'] }
        )
        expect(placementTest(board, nextDoor, 'south-gmo', hex(2, 5), open)).toEqual({
            legal: false,
            reason: 'colour-in-or-next-to-hex'
        })
        const inTheCity = boardPosition(
            { ...gmoAtMobile.railroads, 'south-noj': chartered('red') },
            { ...gmoAtMobile.track, [city('south-new-orleans')]: ['south-noj'] }
        )
        expect(
            placementTest(board, inTheCity, 'south-gmo', city('south-new-orleans'), open)
        ).toEqual({ legal: false, reason: 'colour-in-or-next-to-hex' })
    })

    it('4. lets a railroad build next to its own cubes and next to another colour', () => {
        const otherColour = boardPosition(
            { ...gmoAtMobile.railroads, 'south-sc': chartered('blue') },
            { ...gmoAtMobile.track, [hex(3, 5)]: ['south-sc'] }
        )
        expect(placementTest(board, otherColour, 'south-gmo', hex(2, 5), open)).toEqual({
            legal: true
        })
    })

    it('5. refuses a hex not next to the railroad’s own track (rules-interpretations: Connection by own track)', () => {
        expect(placementTest(board, gmoAtMobile, 'south-gmo', hex(3, 4), open)).toEqual({
            legal: false,
            reason: 'not-connected'
        })
    })

    it('5. is not connected by another railroad’s track, even of the same colour (rules-interpretations: Connection by own track)', () => {
        const position = boardPosition(
            { ...gmoAtMobile.railroads, 'south-cen': chartered('yellow') },
            { ...gmoAtMobile.track, [hex(2, 5)]: ['south-cen'] }
        )
        expect(placementTest(board, position, 'south-gmo', hex(3, 5), open)).toEqual({
            legal: false,
            reason: 'not-connected'
        })
    })

    it('5. puts a starting railroad’s first cube in its home city only (rules-interpretations: Home city)', () => {
        const position = boardPosition({ 'south-sc': chartered('green') })
        expect(placementTest(board, position, 'south-sc', city('south-charleston'), open)).toEqual({
            legal: true
        })
        expect(placementTest(board, position, 'south-sc', city('south-savannah'), open)).toEqual({
            legal: false,
            reason: 'not-connected'
        })
    })

    it('5. puts another railroad’s first cube only in one of its start cities that already holds a cube (rules-interpretations: Home city)', () => {
        const empty = boardPosition({ 'south-wp': chartered('blue') })
        expect(placementTest(board, empty, 'south-wp', city('south-montgomery'), open)).toEqual({
            legal: false,
            reason: 'not-connected'
        })
        const held = boardPosition(
            { 'south-wp': chartered('blue'), 'south-gmo': chartered('red') },
            { [city('south-montgomery')]: ['south-gmo'] }
        )
        expect(placementTest(board, held, 'south-wp', city('south-montgomery'), open)).toEqual({
            legal: true
        })
        expect(homeCandidates(board, held, 'south-wp')).toEqual(['south-montgomery'])
    })

    it('5. lets a map’s random extra starter put its first cube in either start city, even an empty one (rules-interpretations: Home city)', () => {
        const extra: BoardPosition = {
            ...boardPosition({ 'south-wp': chartered('blue') }),
            extraStarterId: 'south-wp'
        }
        expect(homeCandidates(board, extra, 'south-wp')).toEqual([
            'south-atlanta',
            'south-montgomery'
        ])
        expect(placementTest(board, extra, 'south-wp', city('south-montgomery'), open)).toEqual({
            legal: true
        })
        expect(placementTest(board, extra, 'south-wp', city('south-atlanta'), open)).toEqual({
            legal: true
        })
    })

    it('5. puts the first cube in the home city the President chose', () => {
        const position = boardPosition(
            {
                'south-wp': chartered('blue', 'south-montgomery'),
                'south-gmo': chartered('red'),
                'south-mc': chartered('green')
            },
            {
                [city('south-montgomery')]: ['south-gmo'],
                [city('south-atlanta')]: ['south-mc']
            }
        )
        expect(homeCandidates(board, position, 'south-wp')).toEqual([
            'south-atlanta',
            'south-montgomery'
        ])
        expect(placementTest(board, position, 'south-wp', city('south-atlanta'), open)).toEqual({
            legal: false,
            reason: 'not-connected'
        })
        expect(placementTest(board, position, 'south-wp', city('south-montgomery'), open)).toEqual({
            legal: true
        })
    })

    it('6. refuses a colour with no cube left, the cubes on Charter shares counted (rules-interpretations: Supply counts the Charter cube)', () => {
        // Six purple cubes: four on the map and one on each of the two purple Charter shares.
        const position = boardPosition(
            { 'south-gmo': chartered('purple'), 'south-np': chartered('purple') },
            {
                [city('south-mobile')]: ['south-gmo'],
                [city('south-norfolk')]: ['south-np'],
                [hex(7, 1)]: ['south-np'],
                [hex(6, 1)]: ['south-np']
            }
        )
        expect(placementTest(board, position, 'south-gmo', hex(2, 5), open)).toEqual({
            legal: false,
            reason: 'colour-out-of-cubes'
        })
    })

    it('7. refuses a cube the money left cannot pay $3 for (rulebook: Building)', () => {
        expect(
            placementTest(board, gmoAtMobile, 'south-gmo', hex(2, 5), {
                moneyLeft: 2,
                charter: false
            })
        ).toEqual({ legal: false, reason: 'money-short' })
    })

    it('8. refuses, in a charter build, a cube after which no second city can be reached with the money and cubes left (rules-interpretations: Building towards the second city)', () => {
        const position = boardPosition(
            {
                'south-wp': chartered('blue', 'south-montgomery'),
                'south-gmo': chartered('red')
            },
            { [city('south-montgomery')]: ['south-gmo', 'south-wp'] }
        )
        const charter = { moneyLeft: 6, charter: true }
        expect(placementTest(board, position, 'south-wp', hex(1, 3), charter)).toEqual({
            legal: false,
            reason: 'strands-second-city'
        })
        expect(placementTest(board, position, 'south-wp', hex(0, 4), charter)).toEqual({
            legal: true
        })
        expect(
            placementTest(board, position, 'south-wp', hex(1, 3), { moneyLeft: 6, charter: false })
        ).toEqual({ legal: true })
    })

    it('8. no longer guards a charter build once its second city is reached', () => {
        const position = boardPosition(
            { 'south-gmo': chartered('red', 'south-mobile') },
            {
                [city('south-mobile')]: ['south-gmo'],
                [city('south-new-orleans')]: ['south-gmo']
            }
        )
        expect(
            placementTest(board, position, 'south-gmo', hex(2, 5), { moneyLeft: 3, charter: true })
        ).toEqual({ legal: true })
    })

    it('8. counts the cubes left of the colour as well as the money', () => {
        // Sixteen blue cubes: two on Charter shares, two of West Point's and eleven of N&P's on
        // the map once West Point builds again, so one is left.
        const npTrack = [
            city('south-lynchburg'),
            city('south-richmond'),
            city('south-norfolk'),
            hex(5, 1),
            hex(6, 1),
            hex(7, 1),
            hex(5, 2),
            hex(6, 2),
            city('south-wilmington'),
            city('south-charleston'),
            hex(7, 3)
        ]
        const position = boardPosition(
            {
                'south-wp': chartered('blue', 'south-montgomery'),
                'south-np': chartered('blue', 'south-norfolk'),
                'south-gmo': chartered('red')
            },
            {
                [city('south-montgomery')]: ['south-gmo', 'south-wp'],
                ...Object.fromEntries(npTrack.map((hexId) => [hexId, ['south-np']]))
            }
        )
        const charter = { moneyLeft: 30, charter: true }
        expect(placementTest(board, position, 'south-wp', hex(1, 3), charter)).toEqual({
            legal: false,
            reason: 'strands-second-city'
        })
        expect(placementTest(board, position, 'south-wp', hex(0, 4), charter)).toEqual({
            legal: true
        })
    })

    it('names the first clause that fails when several do', () => {
        const position = boardPosition(
            { ...gmoAtMobile.railroads, 'south-sc': chartered('red') },
            { ...gmoAtMobile.track, [hex(3, 4)]: ['south-sc'] }
        )
        const broke = { moneyLeft: 0, charter: true }
        expect(placementTest(board, position, 'south-gmo', hex(4, 1), broke)).toEqual({
            legal: false,
            reason: 'mountain'
        })
        expect(placementTest(board, position, 'south-gmo', hex(3, 4), broke)).toEqual({
            legal: false,
            reason: 'rural-hex-taken'
        })
        expect(placementTest(board, position, 'south-gmo', hex(3, 5), broke)).toEqual({
            legal: false,
            reason: 'colour-in-or-next-to-hex'
        })
        expect(
            placementTest(board, position, 'south-gmo', city('south-new-orleans'), broke)
        ).toEqual({ legal: false, reason: 'money-short' })
    })
})

describe('legal placements', () => {
    it('lists every hex the railroad may build in, in reading order', () => {
        expect(legalPlacements(board, gmoAtMobile, 'south-gmo', open)).toEqual([
            city('south-new-orleans'),
            hex(2, 5)
        ])
        expect(hasLegalPlacement(board, gmoAtMobile, 'south-gmo', open)).toBe(true)
    })

    it('has none when the money is gone', () => {
        const broke = { moneyLeft: 0, charter: false }
        expect(legalPlacements(board, gmoAtMobile, 'south-gmo', broke)).toEqual([])
        expect(hasLegalPlacement(board, gmoAtMobile, 'south-gmo', broke)).toBe(false)
    })
})

describe('the cubes to a second city (rules-interpretations: Building towards the second city)', () => {
    const wpAtMontgomery = boardPosition(
        { 'south-wp': chartered('blue', 'south-montgomery'), 'south-gmo': chartered('red') },
        { [city('south-montgomery')]: ['south-gmo', 'south-wp'] }
    )

    it('counts the fewest cubes from the railroad’s track to a city it does not hold', () => {
        expect(cubesToSecondCity(board, wpAtMontgomery, 'south-wp')).toBe(2)
    })

    it('goes through legal placements only', () => {
        const blocked = boardPosition(
            { ...wpAtMontgomery.railroads, 'south-cen': chartered('yellow') },
            { ...wpAtMontgomery.track, [hex(0, 4)]: ['south-cen'] }
        )
        expect(cubesToSecondCity(board, blocked, 'south-wp')).toBe(3)
    })

    it('finds none from a railroad with no track', () => {
        expect(
            cubesToSecondCity(board, boardPosition({ 'south-wp': chartered('blue') }), 'south-wp')
        ).toBeUndefined()
    })
})
