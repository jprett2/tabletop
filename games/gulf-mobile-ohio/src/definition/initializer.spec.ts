import { describe, expect, it } from 'vitest'
import { MAP_IDS } from '../data/maps.js'
import {
    CURRENT_GULF_MOBILE_OHIO_REVISION,
    GulfMobileOhioGameStateValidator
} from '../model/gameState.js'
import { freshState, seatIds } from '../testing/fixtures.js'
import { GulfMobileOhioColors } from './colors.js'
import { GulfMobileOhioRuntime } from './runtime.js'
import { MachineState } from './states.js'

const PLAYER_COUNTS = [3, 4, 5] as const

describe('initialization', () => {
    it('records the revision the game was created under', () => {
        expect(CURRENT_GULF_MOBILE_OHIO_REVISION).toBe(1)
        expect(freshState().gulfMobileOhioRevision).toBe(CURRENT_GULF_MOBILE_OHIO_REVISION)
    })

    it.each(MAP_IDS)('creates a game on the %s map (rules-interpretations: Maps)', (mapId) => {
        const state = freshState(4, mapId)
        expect(state.mapId).toBe(mapId)
        expect(GulfMobileOhioGameStateValidator.Check(state.dehydrate())).toBe(true)
    })

    it('plays the Southern US when the game names no map (rules-interpretations: Maps)', () => {
        expect(freshState().mapId).toBe('south')
    })

    it.each(PLAYER_COUNTS)(
        'opens a %i-player game on the start player’s choice of action',
        (playerCount) => {
            const state = freshState(playerCount)
            expect(state.machineState).toBe(MachineState.ChoosingAction)
            expect(state.turnManager.turnOrder).toEqual(seatIds(playerCount))
            expect(state.activePlayerIds).toEqual(['dana'])
            expect(state.turnManager.currentTurn()?.playerId).toBe('dana')
        }
    )

    it.each(PLAYER_COUNTS)(
        'gives each of %i players no victory points and a seat colour of their own',
        (playerCount) => {
            const state = freshState(playerCount)
            expect(state.players.map((player) => player.playerId)).toEqual(seatIds(playerCount))
            for (const player of state.players) {
                expect(player.vp).toBe(0)
                expect(GulfMobileOhioColors).toContain(player.color)
            }
            expect(new Set(state.players.map((player) => player.color)).size).toBe(playerCount)
        }
    )

    it('refuses a game of two players (rules-interpretations: Players and money)', () => {
        expect(() => freshState(2)).toThrow(/3 to 5 players/)
    })

    it('keeps the seat colours apart from the six railroad colours', () => {
        const railroadColours = ['green', 'yellow', 'red', 'blue', 'black', 'purple']
        for (const color of GulfMobileOhioRuntime.playerColors) {
            expect(railroadColours).not.toContain(color)
        }
    })
})
