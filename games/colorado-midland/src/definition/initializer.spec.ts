import { describe, expect, it } from 'vitest'
import { MINE_TRACK_LENGTH, PLAYER_COUNTS } from '../data/playerCounts.js'
import { CURRENT_COLORADO_MIDLAND_REVISION } from '../model/gameState.js'
import { createGame, engine, freshState, masterSeed, seatIds } from '../testing/fixtures.js'
import { ColoradoMidlandColors } from './colors.js'
import { MachineState } from './states.js'

describe('initialization', () => {
    it('records the revision the game was created under', () => {
        expect(CURRENT_COLORADO_MIDLAND_REVISION).toBe(1)
        expect(freshState().coloradoMidlandRevision).toBe(CURRENT_COLORADO_MIDLAND_REVISION)
    })

    it.each(PLAYER_COUNTS)(
        'opens a %i-player game on the first railroad choice, the First Player to act',
        (playerCount) => {
            const state = freshState(playerCount)
            expect(state.machineState).toBe(MachineState.ChoosingFirstRailroad)
            expect(state.turnManager.turnOrder).toEqual(seatIds(playerCount))
            expect(state.activePlayerIds).toEqual(['dana'])
            expect(state.turnManager.currentTurn()?.playerId).toBe('dana')
            expect(state.roundManager.currentRound?.number).toBe(1)
        }
    )

    it.each(PLAYER_COUNTS)(
        'gives each of %i players no victory points, a seat colour and empty Holdings',
        (playerCount) => {
            const state = freshState(playerCount)
            expect(state.players.map((player) => player.playerId)).toEqual(seatIds(playerCount))
            for (const player of state.players) {
                expect(player.vp).toBe(0)
                expect(player.holdings).toEqual([])
                expect(ColoradoMidlandColors).toContain(player.color)
            }
            expect(new Set(state.players.map((player) => player.color)).size).toBe(playerCount)
        }
    )

    it.each(PLAYER_COUNTS)(
        'lays out an empty board and an empty Mine Track of three positions per player (%i players)',
        (playerCount) => {
            const state = freshState(playerCount)
            expect(state.track).toEqual({})
            expect(state.railroads).toEqual([])
            expect(state.declinedTakeover).toEqual([])
            expect(state.mineTrack).toEqual(Array(MINE_TRACK_LENGTH[playerCount]).fill(null))
            expect(state.replacementOrder).toEqual([])
            expect(state.setAside).toEqual([])
            expect(state.discards).toEqual([])
            expect(state.endTriggers).toEqual([])
            expect(state.building).toBeUndefined()
        }
    )

    it('refuses two or six players (rules-interpretations: Players)', () => {
        expect(() => freshState(2)).toThrow(/3 to 5 players/)
        const sixSeats = createGame(5)
        sixSeats.players.push({ ...sixSeats.players[0], id: 'wren', name: 'Wren' })
        expect(() => engine.startGame(sixSeats, { masterSeed })).toThrow(/3 to 5 players/)
    })
})
