import { ActionSource, createAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import type { CityId, RailroadId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { presidentialRailroadIds } from '../rules/actionsOffered.js'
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
    validActions,
    type StateRecipe
} from '../testing/fixtures.js'
import { HydratedPresidentialExpansion, PresidentialExpansion } from './presidentialExpansion.js'
import { useFixtureBoard } from '../testing/specBoard.js'

useFixtureBoard()

const city = (cityId: CityId) => FIXTURE_BOARD.cityHexId(cityId)

const expand = (playerId: string, railroadId: RailroadId = 'south-sc') => ({
    type: ActionType.PresidentialExpansion,
    playerId,
    railroadId
})
const expandAction = (playerId: string, railroadId: RailroadId) =>
    new HydratedPresidentialExpansion(
        createAction(PresidentialExpansion, { playerId, railroadId, source: ActionSource.User })
    )

// Dana is South Carolina's President: green, from Charleston to Wilmington.
const DANA_PRESIDENT: StateRecipe = {
    railroads: { 'south-sc': chartered('green') },
    shares: {
        'south-sc': { charterHolderId: 'dana', commonHolderId: 'ann', charterFlipped: true }
    },
    track: {
        [city('south-charleston')]: ['south-sc'],
        [city('south-wilmington')]: ['south-sc']
    }
}

describe('Presidential Expansion (rules-interpretations: Presidential Expansion)', () => {
    it('is offered to the President of a railroad that has a cube to place and $3 to pay for it', () => {
        const state = stateAt(DANA_PRESIDENT)
        expect(presidentialRailroadIds(state, 'dana')).toEqual(['south-sc'])
        expect(validActions(state, 'dana')).toEqual([
            ActionType.CharterRailroad,
            ActionType.PresidentialExpansion,
            ActionType.Pass
        ])
        expect(presidentialRailroadIds(state, 'ann')).toEqual([])
    })

    it('is not offered to a President with less than $3', () => {
        const state = stateAt({ ...DANA_PRESIDENT, cash: { dana: 2 } })
        expect(presidentialRailroadIds(state, 'dana')).toEqual([])
        expect(validActions(state, 'dana')).not.toContain(ActionType.PresidentialExpansion)
    })

    it('is not offered when the railroad’s colour has no cube left', () => {
        const state = stateAt({
            railroads: { 'south-sc': chartered('purple'), 'south-noj': chartered('purple') },
            shares: { 'south-sc': { charterHolderId: 'dana', charterFlipped: false } },
            track: {
                [city('south-charleston')]: ['south-sc'],
                [city('south-wilmington')]: ['south-sc'],
                [city('south-new-orleans')]: ['south-noj'],
                [city('south-mobile')]: ['south-noj']
            }
        })
        expect(presidentialRailroadIds(state, 'dana')).toEqual([])
    })

    it('is refused for a railroad whose Charter the player does not hold', () => {
        const state = stateAt({ ...DANA_PRESIDENT, turnPlayerId: 'ann' })
        expect(expandAction('ann', 'south-sc').verdict(state)).toEqual({
            legal: false,
            reason: 'cannot-expand'
        })
        expect(expandAction('dana', 'south-sc').verdict(state)).toEqual({
            legal: false,
            reason: 'not-your-turn'
        })
    })

    it('opens a build paid from the President’s own cash, one cube at least', () => {
        const run = runAction(stateAt(DANA_PRESIDENT), expand('dana'))
        expect(metadataOf(run.processed[0])).toEqual({ turn: 1 })
        const state = afterAll([run])
        expect(state.machineState).toBe(MachineState.Building)
        expect(state.building).toEqual({
            kind: 'presidential',
            playerId: 'dana',
            railroadId: 'south-sc',
            cubesPlaced: 0
        })
        expect(validActions(state, 'dana')).toEqual([ActionType.PlaceCube])
        const built = afterAll(
            runActions(state, [
                { type: ActionType.PlaceCube, playerId: 'dana', hexId: hex(7, 3) },
                { type: ActionType.FinishBuild, playerId: 'dana' }
            ])
        )
        expect(built.getPlayerState('dana').cash).toBe(27)
        expect(built.machineState).toBe(MachineState.ChoosingAction)
        expect(built.activePlayerIds).toEqual(['rhys'])
    })

    it('waits for the President to finish once they cannot pay for another cube', () => {
        const runs = runActions(stateAt({ ...DANA_PRESIDENT, cash: { dana: 4 } }), [
            expand('dana'),
            { type: ActionType.PlaceCube, playerId: 'dana', hexId: hex(7, 3) }
        ])
        expect(typesOf(lastRun(runs))).toEqual([ActionType.PlaceCube])
        const spent = afterAll(runs)
        expect(spent.getPlayerState('dana').cash).toBe(1)
        expect(spent.machineState).toBe(MachineState.Building)
        expect(validActions(spent, 'dana')).toEqual([ActionType.FinishBuild])
        const state = afterAll([
            runAction(spent, { type: ActionType.FinishBuild, playerId: 'dana' })
        ])
        expect(state.machineState).toBe(MachineState.ChoosingAction)
    })
})
