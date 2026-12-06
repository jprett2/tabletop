import { describe, expect, it } from 'vitest'
import { ActionSpace } from '../data/actionSpaces.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'
import { runAction, seatIds, stateWith, stateWithPlayers } from '../testing/fixtures.js'
import { HydratedChooseAction } from './chooseAction.js'

const { Start, Expand, Merge, Purchase } = ActionSpace

function choose(state: HydratedIberianRailwaysGameState, space: ActionSpace, playerId = 'dana') {
    return runAction(state, { type: ActionType.ChooseAction, playerId, space })
}

describe('choosing an action (rules-interpretations.md, Choosing an action)', () => {
    it.each([
        [Start, MachineState.Building],
        [Merge, MachineState.Building],
        [Purchase, MachineState.Purchasing]
    ])('moves the locomotive to %s and goes on to %s', (space, machineState) => {
        const { after } = choose(stateWith({}), space)
        expect(after.getPlayerState('dana').lastAction).toBe(space)
        expect(after.machineState).toBe(machineState)
        expect(after.activePlayerIds).toEqual(['dana'])
    })

    it('refuses Expand to everyone on the first turn: every locomotive starts in its box', () => {
        for (const playerId of seatIds(4)) {
            const state = stateWith({})
            state.turnManager.series = []
            state.turnManager.startTurn(playerId, state.actionCount)
            state.activePlayerIds = [playerId]
            expect(HydratedChooseAction.choosableSpaces(state, playerId)).toEqual([
                Start,
                Merge,
                Purchase
            ])
            expect(() => choose(state, Expand, playerId)).toThrow(/expand/)
        }
    })

    it('refuses the action whose box holds the locomotive, the one chosen last turn', () => {
        const state = stateWithPlayers({ dana: { lastAction: Merge } })
        expect(() => choose(state, Merge)).toThrow(/merge/)
        expect(choose(state, Expand).after.getPlayerState('dana').lastAction).toBe(Expand)
    })

    it('lets a player with no railway choose Expand or Merge, to do nothing', () => {
        const state = stateWithPlayers({ dana: { lastAction: Start } })
        expect(choose(state, Expand).after.machineState).toBe(MachineState.Building)
        expect(choose(state, Merge).after.machineState).toBe(MachineState.Building)
    })

    it('lets an insolvent player choose, as building and buying then offer only doing nothing', () => {
        const state = stateWithPlayers({ dana: { loans: 16 } })
        expect(choose(state, Start).after.machineState).toBe(MachineState.Building)
    })

    it('refuses a player out of the game', () => {
        const state = stateWith({ out: ['dana'] })
        expect(HydratedChooseAction.choosableSpaces(state, 'dana')).toEqual([])
        expect(() => choose(state, Start)).toThrow(/Start|start/)
    })

    it('refuses a player whose turn it is not', () => {
        expect(HydratedChooseAction.choosableSpaces(stateWith({}), 'rhys')).toEqual([])
        expect(() => choose(stateWith({}), Start, 'rhys')).toThrow(/rhys/)
    })
})
