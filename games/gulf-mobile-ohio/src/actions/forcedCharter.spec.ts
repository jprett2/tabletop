import { ActionSource, createAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import type { CityId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { charterableRailroadIds } from '../rules/actionsOffered.js'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import { afterAll, freshState, runActions, validActions } from '../testing/fixtures.js'
import { CharterRailroad, HydratedCharterRailroad } from './charterRailroad.js'
import { HydratedPass, Pass } from './pass.js'
import { useFixtureBoard } from '../testing/specBoard.js'

useFixtureBoard()

const city = (cityId: CityId) => FIXTURE_BOARD.cityHexId(cityId)

// Dana, the start player, charters South Carolina and wins it alone at the price.
const charterSouthCarolina = (price: number) => [
    { type: ActionType.CharterRailroad, playerId: 'dana', railroadId: 'south-sc' },
    { type: ActionType.PlaceBid, playerId: 'dana', amount: price },
    { type: ActionType.DropOut, playerId: 'rhys' },
    { type: ActionType.DropOut, playerId: 'ann' },
    { type: ActionType.DropOut, playerId: 'tovah' }
]

describe('the forced first charter (rules-interpretations: The forced first charter)', () => {
    it('offers the start player on the Southern US only Charter, and only South Carolina', () => {
        const state = freshState(4, 'south')
        expect(state.activePlayerIds).toEqual(['dana'])
        expect(validActions(state, 'dana')).toEqual([ActionType.CharterRailroad])
        expect(charterableRailroadIds(state)).toEqual(['south-sc'])
        const charterCentral = new HydratedCharterRailroad(
            createAction(CharterRailroad, {
                playerId: 'dana',
                railroadId: 'south-cen',
                source: ActionSource.User
            })
        )
        expect(charterCentral.verdict(state)).toEqual({ legal: false, reason: 'not-available' })
        const pass = new HydratedPass(
            createAction(Pass, { playerId: 'dana', source: ActionSource.User })
        )
        expect(pass.verdict(state)).toEqual({ legal: false, reason: 'first-charter-forced' })
    })

    it('gives way to normal play once South Carolina is chartered and built', () => {
        const state = afterAll(
            runActions(freshState(4, 'south'), [
                ...charterSouthCarolina(9),
                { type: ActionType.PlaceCube, playerId: 'dana', hexId: city('south-charleston') },
                { type: ActionType.PlaceCube, playerId: 'dana', hexId: city('south-wilmington') },
                { type: ActionType.FinishBuild, playerId: 'dana' }
            ])
        )
        expect(state.firstCharterForced).toBe(false)
        expect(state.activePlayerIds).toEqual(['rhys'])
        expect(validActions(state, 'rhys')).toEqual([
            ActionType.CharterRailroad,
            ActionType.AuctionCommon,
            ActionType.Pass
        ])
    })

    it('gives way to normal play when that charter is cancelled, South Carolina still available', () => {
        const state = afterAll(runActions(freshState(4, 'south'), charterSouthCarolina(5)))
        expect(state.machineState).toBe(MachineState.ChoosingAction)
        expect(state.firstCharterForced).toBe(false)
        expect(state.activePlayerIds).toEqual(['rhys'])
        expect(validActions(state, 'rhys')).toEqual([ActionType.CharterRailroad, ActionType.Pass])
        expect(charterableRailroadIds(state)).toHaveLength(8)
        expect(charterableRailroadIds(state)).toContain('south-sc')
    })

    it.each(['france', 'germany'] as const)('forces nothing on %s', (mapId) => {
        const state = freshState(4, mapId)
        expect(validActions(state, 'dana')).toEqual([ActionType.CharterRailroad, ActionType.Pass])
        expect(charterableRailroadIds(state)).toHaveLength(7)
    })
})
