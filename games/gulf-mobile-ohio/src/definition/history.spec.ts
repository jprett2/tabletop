import { describe, expect, it } from 'vitest'
import type { CityId } from '../data/ids.js'
import { MachineState } from '../definition/states.js'
import type { Track } from '../model/gameState.js'
import { FIXTURE_BOARD, fixtureHexId as hex } from '../testing/fixtureMap.js'
import {
    afterAll,
    chartered,
    lastRun,
    metadataOf,
    runAction,
    runActions,
    stateAt,
    typesOf,
    winCharter
} from '../testing/fixtures.js'
import { ActionType } from './actions.js'
import { useFixtureBoard } from '../testing/specBoard.js'

useFixtureBoard()

const city = (cityId: CityId) => FIXTURE_BOARD.cityHexId(cityId)

const placeCube = (hexId: string, playerId = 'dana') => ({
    type: ActionType.PlaceCube,
    playerId,
    hexId
})

// South Carolina, green, at home in Charleston and four cubes on, away from Savannah's start
// city: green then has 26 cubes left, as many as yellow.
const SC_GREEN_TRACK: Track = {
    [city('south-charleston')]: ['south-sc'],
    [hex(6, 4)]: ['south-sc'],
    [hex(6, 5)]: ['south-sc'],
    [hex(7, 5)]: ['south-sc'],
    [hex(7, 4)]: ['south-sc']
}

describe('history records (each action names what its history line needs)', () => {
    it('names the colour in the colour’s record whether the President chose it or the game set it', () => {
        const set = lastRun(winCharter('south-sc', 9)).processed.at(-1)
        expect(set).toMatchObject({ type: ActionType.ChooseColour, colour: 'green' })

        const tied = afterAll(
            winCharter('south-cen', 9, {
                railroads: { 'south-sc': chartered('green') },
                track: SC_GREEN_TRACK
            })
        )
        expect(tied.machineState).toBe(MachineState.ChoosingColour)
        const chosen = runAction(tied, {
            type: ActionType.ChooseColour,
            playerId: 'dana',
            colour: 'yellow'
        })
        expect(chosen.processed[0]).toMatchObject({
            type: ActionType.ChooseColour,
            colour: 'yellow'
        })
    })

    it('names a starting railroad’s home city, derived from its printed city, in the colour’s record', () => {
        const runs = winCharter('south-sc', 9)
        expect(typesOf(lastRun(runs)).at(-1)).toBe(ActionType.ChooseColour)
        expect(metadataOf(lastRun(runs).processed.at(-1))).toEqual({
            turn: 1,
            homeCityId: 'south-charleston'
        })
    })

    it('names the home city in the home’s record whether the President chose it or the game set it, and not in the colour’s record', () => {
        const runs = winCharter('south-wp', 9, {
            railroads: { 'south-wp': { status: 'available' }, 'south-gmo': chartered('red') },
            track: { [city('south-montgomery')]: ['south-gmo'] }
        })
        const [colour, home] = lastRun(runs).processed.slice(-2)
        expect(metadataOf(colour)).toEqual({ turn: 1 })
        expect(home).toMatchObject({ type: ActionType.ChooseHome, cityId: 'south-montgomery' })
    })

    it('names who paid for each cube: the treasury of a charter or Common share build, or the President’s cash', () => {
        const fromTreasury = runAction(
            afterAll(winCharter('south-sc', 9)),
            placeCube(city('south-charleston'))
        )
        expect(metadataOf(fromTreasury.processed[0])).toMatchObject({
            cost: 3,
            paidFrom: 'treasury'
        })

        const presidential = stateAt({
            railroads: { 'south-sc': chartered('green') },
            shares: { 'south-sc': { charterHolderId: 'dana', charterFlipped: false } },
            track: { [city('south-charleston')]: ['south-sc'] }
        })
        const fromCash = runActions(presidential, [
            { type: ActionType.PresidentialExpansion, playerId: 'dana', railroadId: 'south-sc' },
            placeCube(hex(7, 3))
        ])
        expect(metadataOf(lastRun(fromCash).processed[0])).toMatchObject({
            cost: 3,
            paidFrom: 'cash'
        })
    })
})
