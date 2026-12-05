import { Color } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { RAILROADS } from '../data/railroads.js'
import {
    createGameFor,
    engine,
    FIXTURE_PLAYER_IDS,
    freshState,
    masterSeed
} from '../testing/fixtures.js'
import { MachineState } from './states.js'

describe('SncfGameInitializer (Setup)', () => {
    it('seats 3 to 6 players and refuses 2 or 7 (rules-interpretations: Players)', () => {
        for (const playerCount of [3, 4, 5, 6]) {
            expect(freshState(playerCount).players).toHaveLength(playerCount)
        }
        for (const playerIds of [
            ['dana', 'rhys'],
            [...FIXTURE_PLAYER_IDS, 'seventh']
        ]) {
            expect(() => engine.startGame(createGameFor(playerIds), { masterSeed })).toThrow(
                /3 to 6 players/
            )
        }
    })

    it('gives the first seat the Locomotive and the first turn, choosing an action', () => {
        const state = freshState(4)
        expect(state.turnManager.turnOrder).toEqual(['dana', 'rhys', 'ann', 'tovah'])
        expect(state.activePlayerIds).toEqual(['dana'])
        expect(state.turnManager.currentTurn()?.playerId).toBe('dana')
        expect(state.machineState).toBe(MachineState.ChoosingAction)
    })

    it('deals up to five seats colours apart from the railroads, and green only to a sixth (the six-player exception)', () => {
        const railroadColours = RAILROADS.map((railroad) => railroad.colour)
        for (const playerCount of [3, 4, 5]) {
            const colours = freshState(playerCount).players.map((player) => player.color)
            expect(colours.some((colour) => railroadColours.includes(colour))).toBe(false)
            expect(new Set(colours).size).toBe(playerCount)
        }
        const six = freshState(6).players.map((player) => player.color)
        expect(new Set(six).size).toBe(6)
        expect(six.filter((colour) => railroadColours.includes(colour))).toEqual([Color.Green])
    })
})
