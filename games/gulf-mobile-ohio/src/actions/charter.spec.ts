import { ActionSource, createAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import type { RailroadColour } from '../data/colours.js'
import type { CityId, RailroadId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { Track } from '../model/gameState.js'
import { charterableRailroadIds } from '../rules/actionsOffered.js'
import { homeOptions, leadingColours } from '../rules/charter.js'
import { legalPlacements } from '../rules/placement.js'
import { cubesLeft } from '../rules/supply.js'
import { FIXTURE_BOARD, fixtureHexId as hex } from '../testing/fixtureMap.js'
import {
    afterAll,
    chartered,
    metadataOf,
    runActions,
    stateAt,
    typesOf,
    validActions,
    type ActionRun,
    type StateRecipe
} from '../testing/fixtures.js'
import { ChooseColour, HydratedChooseColour } from './chooseColour.js'
import { ChooseHome, HydratedChooseHome } from './chooseHome.js'

const city = (cityId: CityId) => FIXTURE_BOARD.cityHexId(cityId)

const chooseColour = (colour: RailroadColour) => ({
    type: ActionType.ChooseColour,
    playerId: 'dana',
    colour
})
const chooseHome = (cityId: CityId) => ({ type: ActionType.ChooseHome, playerId: 'dana', cityId })

const chooseColourAction = (colour: RailroadColour) =>
    new HydratedChooseColour(
        createAction(ChooseColour, { playerId: 'dana', colour, source: ActionSource.User })
    )
const chooseHomeAction = (cityId: CityId) =>
    new HydratedChooseHome(
        createAction(ChooseHome, { playerId: 'dana', cityId, source: ActionSource.User })
    )

// Dana charters the railroad and wins it alone at the price; Rhys, Ann and Tovah drop out.
function winCharter(railroadId: RailroadId, price: number, recipe: StateRecipe = {}): ActionRun[] {
    return runActions(stateAt(recipe), [
        { type: ActionType.CharterRailroad, playerId: 'dana', railroadId },
        { type: ActionType.PlaceBid, playerId: 'dana', amount: price },
        { type: ActionType.DropOut, playerId: 'rhys' },
        { type: ActionType.DropOut, playerId: 'ann' },
        { type: ActionType.DropOut, playerId: 'tovah' }
    ])
}

function lastRun(runs: readonly ActionRun[]): ActionRun {
    const last = runs.at(-1)
    if (last === undefined) {
        throw new Error('No action was run')
    }
    return last
}

// South Carolina, green, at home in Charleston and four cubes on, two of them next to Savannah:
// green then has 26 cubes left, as many as yellow.
const SC_GREEN_TRACK: Track = {
    [city('south-charleston')]: ['south-sc'],
    [hex(6, 4)]: ['south-sc'],
    [hex(6, 5)]: ['south-sc'],
    [hex(7, 5)]: ['south-sc'],
    [hex(7, 4)]: ['south-sc']
}
const GREEN_TIES_YELLOW: StateRecipe = {
    railroads: { 'south-sc': chartered('green') },
    track: SC_GREEN_TRACK
}

describe('a charter’s colour (rules-interpretations: Colour and its cube)', () => {
    it('is the one colour with the most cubes left, set by itself, its cube counting against the supply', () => {
        const runs = winCharter('south-sc', 9)
        const last = lastRun(runs)
        expect(typesOf(last)).toEqual([
            ActionType.DropOut,
            ActionType.AwardShare,
            ActionType.ChooseColour
        ])
        expect(metadataOf(last.processed[2])).toEqual({ turn: 1 })
        const state = afterAll(runs)
        expect(state.railroads['south-sc']).toEqual({ status: 'chartered', colour: 'green' })
        expect(cubesLeft(state, 'green')).toBe(31)
        expect(state.machineState).toBe(MachineState.Building)
    })

    it('is the President’s choice among the tied colours, and only those', () => {
        const state = afterAll(winCharter('south-cen', 9, GREEN_TIES_YELLOW))
        expect(state.machineState).toBe(MachineState.ChoosingColour)
        expect(leadingColours(state)).toEqual(['green', 'yellow'])
        expect(state.activePlayerIds).toEqual(['dana'])
        expect(validActions(state, 'dana')).toEqual([ActionType.ChooseColour])
        expect(validActions(state, 'rhys')).toEqual([])
        expect(chooseColourAction('red').verdict(state)).toEqual({
            legal: false,
            reason: 'not-a-leading-colour'
        })
        const chosen = afterAll(runActions(state, [chooseColour('yellow')]))
        expect(chosen.railroads['south-cen']).toEqual({ status: 'chartered', colour: 'yellow' })
        expect(chosen.machineState).toBe(MachineState.Building)
    })

    it('may be a tied colour that cannot build, which cancels the charter (rules-interpretations: Cancelling a charter)', () => {
        const state = afterAll(winCharter('south-cen', 9, GREEN_TIES_YELLOW))
        const run = lastRun(runActions(state, [chooseColour('green')]))
        expect(typesOf(run)).toEqual([ActionType.ChooseColour, ActionType.CancelCharter])
        const after = afterAll([run])
        expect(after.railroads['south-cen']).toEqual({ status: 'available' })
        expect(after.getPlayerState('dana').cash).toBe(30)
    })
})

describe('a cancelled charter (rules-interpretations: Cancelling a charter)', () => {
    it('follows a bid under $9 that cannot pay for the three cubes from Memphis to a second city: bid and share go back', () => {
        const runs = winCharter('south-mc', 8)
        const last = lastRun(runs)
        expect(typesOf(last)).toEqual([
            ActionType.DropOut,
            ActionType.AwardShare,
            ActionType.ChooseColour,
            ActionType.CancelCharter
        ])
        expect(metadataOf(last.processed[3])).toEqual({
            turn: 1,
            railroadId: 'south-mc',
            refund: 8
        })
        const state = afterAll(runs)
        expect(state.getPlayerState('dana').cash).toBe(30)
        expect(state.shares['south-mc']).toEqual({ charterFlipped: false })
        expect(state.railroads['south-mc']).toEqual({ status: 'available' })
        expect(cubesLeft(state, 'green')).toBe(32)
        expect(state.building).toBeUndefined()
        expect(state.machineState).toBe(MachineState.ChoosingAction)
        expect(state.activePlayerIds).toEqual(['rhys'])
    })

    it('does not follow a $9 bid from Memphis, enough for three cubes', () => {
        const state = afterAll(winCharter('south-mc', 9))
        expect(state.machineState).toBe(MachineState.Building)
        expect(state.railroads['south-mc']).toEqual({ status: 'chartered', colour: 'green' })
    })

    it('follows a colour already next to the home city on another railroad', () => {
        const state = afterAll(
            winCharter('south-ww', 12, {
                railroads: { 'south-sc': chartered('green') },
                track: { [city('south-charleston')]: ['south-sc'] }
            })
        )
        expect(state.railroads['south-ww']).toEqual({ status: 'available' })
        expect(state.getPlayerState('dana').cash).toBe(30)
        expect(state.machineState).toBe(MachineState.ChoosingAction)
    })

    it('counts as a Pass, one more in a row (rules-interpretations: A cancelled charter is a Pass)', () => {
        const state = afterAll(winCharter('south-mc', 8, { consecutivePasses: 2 }))
        expect(state.consecutivePasses).toBe(3)
    })

    it('leaves the railroad available to charter again', () => {
        const state = afterAll(winCharter('south-mc', 8))
        expect(charterableRailroadIds(state)).toContain('south-mc')
    })
})

describe('a charter’s home city (rules-interpretations: Home city)', () => {
    it('is a starting railroad’s printed city, derived and never stored', () => {
        const state = afterAll(winCharter('south-sc', 9))
        expect(state.railroads['south-sc']).not.toHaveProperty('homeCityId')
        expect(
            legalPlacements(FIXTURE_BOARD, state, 'south-sc', { moneyLeft: 9, charter: true })
        ).toEqual([city('south-charleston')])
    })

    it('is set by itself for another railroad when one of its start cities holds a cube', () => {
        const runs = winCharter('south-wp', 9, {
            railroads: { 'south-wp': { status: 'available' }, 'south-gmo': chartered('red') },
            track: { [city('south-montgomery')]: ['south-gmo'] }
        })
        expect(typesOf(lastRun(runs))).toEqual([
            ActionType.DropOut,
            ActionType.AwardShare,
            ActionType.ChooseColour,
            ActionType.ChooseHome
        ])
        const state = afterAll(runs)
        expect(state.railroads['south-wp']).toEqual({
            status: 'chartered',
            colour: 'green',
            homeCityId: 'south-montgomery'
        })
        expect(state.machineState).toBe(MachineState.Building)
    })

    const BOTH_START_CITIES_HELD: StateRecipe = {
        railroads: {
            'south-wp': { status: 'available' },
            'south-gmo': chartered('red'),
            'south-mc': chartered('black')
        },
        track: {
            [city('south-montgomery')]: ['south-gmo'],
            [city('south-atlanta')]: ['south-mc']
        }
    }

    it('is the President’s choice when both start cities hold a cube', () => {
        const state = afterAll(winCharter('south-wp', 9, BOTH_START_CITIES_HELD))
        expect(state.machineState).toBe(MachineState.ChoosingHome)
        expect(homeOptions(FIXTURE_BOARD, state, 'south-wp', 9)).toEqual([
            'south-atlanta',
            'south-montgomery'
        ])
        expect(validActions(state, 'dana')).toEqual([ActionType.ChooseHome])
        expect(chooseHomeAction('south-macon').verdict(state)).toEqual({
            legal: false,
            reason: 'not-a-home-option'
        })
        const chosen = afterAll(runActions(state, [chooseHome('south-atlanta')]))
        expect(chosen.railroads['south-wp']).toEqual({
            status: 'chartered',
            colour: 'green',
            homeCityId: 'south-atlanta'
        })
        expect(chosen.machineState).toBe(MachineState.Building)
        expect(
            legalPlacements(FIXTURE_BOARD, chosen, 'south-wp', { moneyLeft: 9, charter: true })
        ).toEqual([city('south-atlanta')])
    })

    it('is offered only where a second city can then be reached', () => {
        const runs = winCharter('south-wp', 6, BOTH_START_CITIES_HELD)
        expect(typesOf(lastRun(runs)).at(-1)).toBe(ActionType.ChooseHome)
        expect(afterAll(runs).railroads['south-wp']).toMatchObject({
            homeCityId: 'south-atlanta'
        })
    })

    it('may be either start city of a map’s random extra starter, even an empty one, the President choosing', () => {
        const state = afterAll(
            winCharter('south-wp', 9, {
                railroads: { 'south-wp': { status: 'available' } },
                extraStarterId: 'south-wp'
            })
        )
        expect(state.machineState).toBe(MachineState.ChoosingHome)
        expect(homeOptions(FIXTURE_BOARD, state, 'south-wp', 9)).toEqual([
            'south-atlanta',
            'south-montgomery'
        ])
    })
})
