import { reportGameProgress } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import type { CityId } from '../data/ids.js'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import {
    afterAll,
    chartered,
    freshState,
    runActions,
    stateAt,
    type StateRecipe
} from '../testing/fixtures.js'
import { ActionType } from './actions.js'
import { GulfMobileOhioProgression } from './progression.js'
import { GulfMobileOhioRuntime } from './runtime.js'
import { useFixtureBoard } from '../testing/specBoard.js'

useFixtureBoard()

const city = (cityId: CityId) => FIXTURE_BOARD.cityHexId(cityId)
const pass = (playerId: string) => ({ type: ActionType.Pass, playerId })

const progression = new GulfMobileOhioProgression()

// Four colours on the map, and purple only on the Charter share of a railroad yet to build.
const FOUR_COLOURS_ON_THE_MAP: StateRecipe = {
    railroads: {
        'south-gmo': chartered('green'),
        'south-noj': chartered('yellow'),
        'south-cen': chartered('red'),
        'south-np': chartered('blue'),
        'south-ww': chartered('purple')
    },
    track: {
        [city('south-mobile')]: ['south-gmo'],
        [city('south-new-orleans')]: ['south-noj'],
        [city('south-savannah')]: ['south-cen'],
        [city('south-norfolk')]: ['south-np']
    }
}

describe('game progress (the turn, and the colours on the map of six)', () => {
    it('starts at turn 1 with no colour on the map', () => {
        expect(progression.progress(freshState(4).dehydrate())).toEqual({
            fraction: 0,
            label: 'Turn 1 · colours on the map 0 of 6'
        })
    })

    it('counts the colours with a cube on the map, not those only on a Charter share', () => {
        expect(progression.progress(stateAt(FOUR_COLOURS_ON_THE_MAP).dehydrate())).toEqual({
            fraction: 4 / 6,
            label: 'Turn 1 · colours on the map 4 of 6'
        })
    })

    it('numbers the turn from the turns taken', () => {
        const state = afterAll(runActions(stateAt(), [pass('dana'), pass('rhys')]))
        expect(progression.progress(state.dehydrate()).label).toBe(
            'Turn 3 · colours on the map 0 of 6'
        )
    })

    it('reports the whole way once the game is over, at its last turn', () => {
        const state = afterAll(
            runActions(stateAt({ ...FOUR_COLOURS_ON_THE_MAP, consecutivePasses: 2 }), [
                pass('dana'),
                pass('rhys')
            ])
        )
        expect(state.result).toBeDefined()
        expect(progression.progress(state.dehydrate())).toEqual({
            fraction: 1,
            label: 'Turn 2 · colours on the map 4 of 6'
        })
    })

    it('is reported by the runtime as a valid game progress', () => {
        const state = stateAt(FOUR_COLOURS_ON_THE_MAP).dehydrate()
        expect(GulfMobileOhioRuntime.progression).toBeInstanceOf(GulfMobileOhioProgression)
        expect(reportGameProgress(GulfMobileOhioRuntime, state)).toEqual({
            fraction: 0.667,
            label: 'Turn 1 · colours on the map 4 of 6'
        })
    })
})
