import {
    ActionSource,
    GameAction,
    TerminalStateHandler,
    assert,
    createAction
} from '@tabletop/common'
import type * as Type from 'typebox'
import * as Value from 'typebox/value'
import { describe, expect, it } from 'vitest'
import { AwardShare } from '../actions/awardShare.js'
import { CancelCharter } from '../actions/cancelCharter.js'
import { EndGame } from '../actions/endGame.js'
import { PayDividends } from '../actions/payDividends.js'
import { ActionType } from './actions.js'
import { GulfMobileOhioApiActions } from './apiActions.js'
import { GulfMobileOhioRuntime } from './runtime.js'
import { GulfMobileOhioStateHandlers } from './stateHandlers.js'
import { MachineState } from './states.js'

// The game's own actions, taken in a cascade and never submitted by a player.
const SYSTEM_ACTIONS: Record<string, Type.TSchema> = {
    [ActionType.AwardShare]: AwardShare,
    [ActionType.CancelCharter]: CancelCharter,
    [ActionType.PayDividends]: PayDividends,
    [ActionType.EndGame]: EndGame
}

function isGameAction(value: unknown): value is GameAction {
    return Value.Check(GameAction, value)
}

describe('the runtime', () => {
    it('lists every action a player submits with the API, and the game’s own apart', () => {
        const listed = [...Object.keys(GulfMobileOhioApiActions), ...Object.keys(SYSTEM_ACTIONS)]
        expect(listed.toSorted()).toEqual(Object.values(ActionType).toSorted())
    })

    it.each(Object.entries({ ...GulfMobileOhioApiActions, ...SYSTEM_ACTIONS }))(
        'hydrates %s',
        (type, schema) => {
            const data = createAction(schema, { playerId: 'dana', source: ActionSource.User })
            assert(isGameAction(data), `${type} is an action`)
            expect(GulfMobileOhioRuntime.hydrator.hydrateAction(data).type).toBe(type)
        }
    )

    it.each(Object.values(MachineState))('gives %s a handler of its own', (machineState) => {
        expect(GulfMobileOhioStateHandlers[machineState]).not.toBeInstanceOf(TerminalStateHandler)
    })
})
