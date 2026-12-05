import { describe, expect, it } from 'vitest'
import { boardMap } from '../data/boardMaps.js'
import { initialRailroads, initialShares } from '../rules/setup.js'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import { fixtureBoardFor, freshState } from '../testing/fixtures.js'
import { LARGE_FIXTURE_BOARD, largeFixtureBoardFor } from '../testing/largeFixtureMap.js'
import { playMapsOn } from './boards.js'
import {
    GulfMobileOhioGameStateValidator,
    HydratedGulfMobileOhioGameState,
    type GulfMobileOhioGameState
} from './gameState.js'
import { useFixtureBoard } from '../testing/specBoard.js'

useFixtureBoard()

function stateWith(change: (state: GulfMobileOhioGameState) => void): GulfMobileOhioGameState {
    const state = structuredClone(freshState(4, 'south').dehydrate())
    change(state)
    return state
}

describe('the game state', () => {
    it('survives dehydration and hydration unchanged', () => {
        const state = freshState(4, 'south')
        const copy = new HydratedGulfMobileOhioGameState(structuredClone(state.dehydrate()))
        expect(copy.dehydrate()).toEqual(state.dehydrate())
    })

    it('plays on its map’s board unless specs play the map on another, and never stores the board', () => {
        const data = freshState(4, 'south').dehydrate()
        const onFixture = new HydratedGulfMobileOhioGameState(data)
        expect(onFixture.board).toBe(FIXTURE_BOARD)
        expect(onFixture.dehydrate()).toEqual(data)
        const france = freshState(4, 'france').dehydrate()
        expect(new HydratedGulfMobileOhioGameState(france).board).toBe(boardMap('france'))
        playMapsOn(boardMap)
        try {
            expect(new HydratedGulfMobileOhioGameState(data).board).toBe(boardMap('south'))
        } finally {
            playMapsOn(fixtureBoardFor)
        }
    })

    it('reads its board through a proxy, as a guarded view of the state does', () => {
        const state = freshState(4, 'south')
        const guarded = new Proxy(state, {
            get: (target, property, receiver) => Reflect.get(target, property, receiver)
        })
        expect(guarded.board).toBe(FIXTURE_BOARD)
    })

    it('holds a chartered railroad with its colour, its home city and its two shares', () => {
        const state = stateWith((draft) => {
            draft.railroads['south-wp'] = {
                status: 'chartered',
                colour: 'blue',
                homeCityId: 'south-montgomery'
            }
            draft.shares['south-wp'] = {
                charterHolderId: 'dana',
                commonHolderId: 'rhys',
                charterFlipped: true
            }
            draft.track['hex.0.3'] = ['south-gmo', 'south-wp']
            draft.building = {
                kind: 'charter',
                playerId: 'dana',
                railroadId: 'south-wp',
                treasury: 13,
                cubesPlaced: 1
            }
        })
        expect(GulfMobileOhioGameStateValidator.Check(state)).toBe(true)
    })

    it('refuses a chartered railroad with no colour', () => {
        const state = stateWith((draft) => {
            Object.assign(draft.railroads, { 'south-sc': { status: 'chartered' } })
        })
        expect(GulfMobileOhioGameStateValidator.Check(state)).toBe(false)
    })

    it('refuses a sale marker beyond its second space', () => {
        expect(
            GulfMobileOhioGameStateValidator.Check(stateWith((draft) => (draft.saleMarker = 3)))
        ).toBe(false)
    })

    it('refuses a railroad of another map', () => {
        const state = stateWith((draft) => {
            draft.railroads['france-paris'] = { status: 'available' }
            draft.shares['france-paris'] = { charterFlipped: false }
        })
        expect(GulfMobileOhioGameStateValidator.Check(state)).toBe(false)
    })

    it('checks the railroads and shares against the board its map is played on', () => {
        const onFixture = freshState(4, 'south').dehydrate()
        playMapsOn(largeFixtureBoardFor)
        try {
            expect(GulfMobileOhioGameStateValidator.Check(onFixture)).toBe(false)
            const onLargeFixture = structuredClone(onFixture)
            onLargeFixture.railroads = initialRailroads(LARGE_FIXTURE_BOARD)
            onLargeFixture.shares = initialShares(LARGE_FIXTURE_BOARD)
            expect(GulfMobileOhioGameStateValidator.Check(onLargeFixture)).toBe(true)
        } finally {
            playMapsOn(fixtureBoardFor)
        }
    })

    it('refuses a railroad twice in one hex', () => {
        const state = stateWith((draft) => {
            draft.track['hex.0.3'] = ['south-gmo', 'south-gmo']
        })
        expect(GulfMobileOhioGameStateValidator.Check(state)).toBe(false)
    })

    it('pays a charter or Common share build from its treasury and a presidential build from the President', () => {
        const presidentialWithTreasury = stateWith((draft) => {
            draft.building = {
                kind: 'presidential',
                playerId: 'dana',
                railroadId: 'south-sc',
                treasury: 3,
                cubesPlaced: 0
            }
        })
        const charterWithout = stateWith((draft) => {
            draft.building = {
                kind: 'charter',
                playerId: 'dana',
                railroadId: 'south-sc',
                cubesPlaced: 0
            }
        })
        expect(GulfMobileOhioGameStateValidator.Check(presidentialWithTreasury)).toBe(false)
        expect(GulfMobileOhioGameStateValidator.Check(charterWithout)).toBe(false)
    })
})
