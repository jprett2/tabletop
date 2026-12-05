import { ActionSource, TerminalStateHandler } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { ActionType } from './actions.js'
import { ColoradoMidlandApiActions } from './apiActions.js'
import { ColoradoMidlandHydrator } from './hydrator.js'
import { ColoradoMidlandRuntime } from './runtime.js'
import { ColoradoMidlandStateHandlers } from './stateHandlers.js'
import { MachineState } from './states.js'

// Each action, as the system or a player would submit it, with the fields its schema requires.
const SUBMITTED: Record<ActionType, Record<string, unknown>> = {
    [ActionType.ChooseFirstRailroad]: { playerId: 'dana', railroadId: 'railroad.purple' },
    [ActionType.PlaceClaim]: { playerId: 'dana', districtId: 'aspen' },
    [ActionType.Build]: { playerId: 'dana' },
    [ActionType.BuildTrack]: { playerId: 'dana', railroadId: 'railroad.purple', hexId: 'hex.1.0' },
    [ActionType.FinishBuild]: { playerId: 'dana' },
    [ActionType.TakeOverGroup]: { playerId: 'dana', groupId: 'railroad.red' },
    [ActionType.DeclineTakeover]: { playerId: 'dana' },
    [ActionType.StartRailroad]: { playerId: 'dana', groupId: 'railroad.red', cityId: 'pueblo' },
    [ActionType.ShutDownMine]: {
        playerId: 'dana',
        mineId: 'mine-1',
        replacementDistrictId: 'aspen'
    },
    [ActionType.ScoreMines]: {},
    [ActionType.CloseMines]: {},
    [ActionType.EndRound]: {},
    [ActionType.EndGame]: {}
}

// Actions only the system takes. Finish Build is the system's at 0 points and the builder's when
// points are left and nothing fits, so it is both.
const SYSTEM_ONLY: readonly ActionType[] = [
    ActionType.ScoreMines,
    ActionType.CloseMines,
    ActionType.EndRound,
    ActionType.EndGame
]

describe('registration (machine states and actions)', () => {
    it('maps every machine state to a handler of its own, none a placeholder', () => {
        const states = Object.values(MachineState)
        expect(ColoradoMidlandRuntime.stateHandlers).toBe(ColoradoMidlandStateHandlers)
        expect(Object.keys(ColoradoMidlandStateHandlers).toSorted()).toEqual(states.toSorted())
        for (const state of states) {
            expect(ColoradoMidlandStateHandlers[state]).not.toBeInstanceOf(TerminalStateHandler)
        }
        const handlers = new Set(states.map((state) => ColoradoMidlandStateHandlers[state]))
        expect(handlers.size).toBe(states.length)
    })

    it.each(Object.values(ActionType))('hydrates a %s action', (type) => {
        const hydrated = new ColoradoMidlandHydrator().hydrateAction({
            id: 'a',
            gameId: 'g',
            source: SYSTEM_ONLY.includes(type) ? ActionSource.System : ActionSource.User,
            type,
            ...SUBMITTED[type]
        })
        expect(hydrated.type).toBe(type)
    })

    it('offers every action a player submits over the API, Finish Build included, and none only the system takes', () => {
        expect(Object.keys(ColoradoMidlandApiActions).toSorted()).toEqual(
            Object.values(ActionType)
                .filter((type) => !SYSTEM_ONLY.includes(type))
                .toSorted()
        )
        expect(Object.keys(ColoradoMidlandApiActions)).toContain(ActionType.FinishBuild)
    })
})
