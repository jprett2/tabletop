import { ActionSource, createAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import type { RailroadId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { RailroadStates } from '../model/gameState.js'
import { charterableRailroadIds } from '../rules/actionsOffered.js'
import {
    afterAll,
    metadataOf,
    runAction,
    runActions,
    stateAt,
    validActions
} from '../testing/fixtures.js'
import { CharterRailroad, HydratedCharterRailroad } from './charterRailroad.js'
import { HydratedPass, Pass } from './pass.js'
import { useFixtureBoard } from '../testing/specBoard.js'

useFixtureBoard()

const charter = (playerId: string, railroadId: RailroadId) => ({
    type: ActionType.CharterRailroad,
    playerId,
    railroadId
})
const pass = (playerId: string) => ({ type: ActionType.Pass, playerId })

const charterAction = (playerId: string, railroadId: RailroadId) =>
    new HydratedCharterRailroad(
        createAction(CharterRailroad, { playerId, railroadId, source: ActionSource.User })
    )
const passAction = (playerId: string) =>
    new HydratedPass(createAction(Pass, { playerId, source: ActionSource.User }))

describe('choosing an action (rules-interpretations: Actions offered)', () => {
    it('offers the turn player Charter and Pass, and the others nothing', () => {
        const state = stateAt()
        expect(state.activePlayerIds).toEqual(['dana'])
        expect(validActions(state, 'dana')).toEqual([ActionType.CharterRailroad, ActionType.Pass])
        expect(validActions(state, 'rhys')).toEqual([])
    })

    it('offers to charter every available railroad and no other', () => {
        const state = stateAt({
            railroads: { 'south-sc': { status: 'chartered', colour: 'green' } }
        })
        expect(charterableRailroadIds(state)).toEqual([
            'south-vc',
            'south-np',
            'south-gmo',
            'south-mc',
            'south-cen',
            'south-ww',
            'south-noj'
        ])
        expect(charterAction('dana', 'south-sc').verdict(state)).toEqual({
            legal: false,
            reason: 'not-available'
        })
        expect(charterAction('dana', 'south-wp').verdict(state)).toEqual({
            legal: false,
            reason: 'not-available'
        })
    })

    it('does not offer Charter when no railroad is available', () => {
        const railroads: RailroadStates = {}
        for (const railroadId of charterableRailroadIds(stateAt())) {
            railroads[railroadId] = { status: 'chartered', colour: 'green' }
        }
        expect(validActions(stateAt({ railroads }), 'dana')).toEqual([ActionType.Pass])
    })

    it('refuses an action from anyone but the turn player', () => {
        const state = stateAt()
        expect(charterAction('rhys', 'south-cen').verdict(state)).toEqual({
            legal: false,
            reason: 'not-your-turn'
        })
        expect(passAction('rhys').verdict(state)).toEqual({ legal: false, reason: 'not-your-turn' })
    })
})

describe('Charter a Railroad (rules-interpretations: Auction order)', () => {
    it('puts the railroad’s Charter share up for auction, the turn player to open', () => {
        const run = runAction(stateAt(), charter('dana', 'south-cen'))
        expect(metadataOf(run.processed[0])).toEqual({ turn: 1 })
        const state = afterAll([run])
        expect(state.machineState).toBe(MachineState.Bidding)
        expect(state.auction).toMatchObject({ railroadId: 'south-cen', share: 'charter' })
        expect(state.activePlayerIds).toEqual(['dana'])
        expect(validActions(state, 'dana')).toEqual([ActionType.PlaceBid])
    })
})

describe('Pass (rules-interpretations: A cancelled charter is a Pass)', () => {
    it('ends the turn, and the next player clockwise chooses', () => {
        const run = runAction(stateAt({ turnPlayerId: 'tovah' }), pass('tovah'))
        expect(metadataOf(run.processed[0])).toEqual({ turn: 1 })
        const state = afterAll([run])
        expect(state.machineState).toBe(MachineState.ChoosingAction)
        expect(state.activePlayerIds).toEqual(['dana'])
        expect(state.turnManager.currentTurn()?.playerId).toBe('dana')
    })

    it('counts the passes in a row, each one more', () => {
        const state = afterAll(
            runActions(stateAt({ consecutivePasses: 1 }), [pass('dana'), pass('rhys')])
        )
        expect(state.consecutivePasses).toBe(3)
        expect(state.activePlayerIds).toEqual(['ann'])
    })

    it('numbers each turn in its actions’ records', () => {
        const runs = runActions(stateAt(), [pass('dana'), pass('rhys'), pass('ann')])
        expect(runs.map((run) => metadataOf(run.processed[0]))).toEqual([
            { turn: 1 },
            { turn: 2 },
            { turn: 3 }
        ])
    })
})
