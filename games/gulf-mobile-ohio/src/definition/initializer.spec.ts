import { describe, expect, it } from 'vitest'
import { BOARD_MAPS } from '../data/boardMaps.js'
import { MAP_IDS } from '../data/maps.js'
import { PLAYER_COUNTS, STARTING_CASH } from '../data/playerCounts.js'
import {
    CURRENT_GULF_MOBILE_OHIO_REVISION,
    GulfMobileOhioGameStateValidator
} from '../model/gameState.js'
import { playMapsOn } from '../model/boards.js'
import { fixtureBoardFor, freshState, seatIds } from '../testing/fixtures.js'
import { LARGE_FIXTURE_BOARD, largeFixtureBoardFor } from '../testing/largeFixtureMap.js'
import { GulfMobileOhioColors } from './colors.js'
import { GulfMobileOhioRuntime } from './runtime.js'
import { MachineState } from './states.js'
import { useFixtureBoard } from '../testing/specBoard.js'

useFixtureBoard()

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

    it('sets up the railroads and shares of the board the map is played on', () => {
        playMapsOn(largeFixtureBoardFor)
        try {
            const state = freshState(4, 'south')
            const railroadIds = LARGE_FIXTURE_BOARD.railroads.map((railroad) => railroad.id)
            expect(Object.keys(state.railroads)).toEqual(railroadIds)
            expect(Object.keys(state.shares)).toEqual(railroadIds)
            expect(railroadIds.filter((id) => state.railroads[id]?.status === 'available')).toEqual(
                LARGE_FIXTURE_BOARD.railroads
                    .filter((railroad) => railroad.starting)
                    .map((railroad) => railroad.id)
            )
            expect(GulfMobileOhioGameStateValidator.Check(state.dehydrate())).toBe(true)
        } finally {
            playMapsOn(fixtureBoardFor)
        }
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

    it.each(PLAYER_COUNTS)(
        'gives each of %i players the starting cash (rules-interpretations: Players and money)',
        (playerCount) => {
            const state = freshState(playerCount)
            for (const player of state.players) {
                expect(player.cash).toBe(STARTING_CASH[playerCount])
            }
        }
    )

    it.each(MAP_IDS)('lays out an empty board, the sale marker on Start, on %s', (mapId) => {
        const state = freshState(4, mapId)
        expect(state.track).toEqual({})
        expect(state.saleMarker).toBe(0)
        expect(state.consecutivePasses).toBe(0)
        expect(state.auction).toBeUndefined()
        expect(state.building).toBeUndefined()
    })

    it.each(MAP_IDS)(
        'makes the starting railroads available and leaves every share unsold on %s (rules-interpretations: Maps and their starting railroads)',
        (mapId) => {
            const state = freshState(4, mapId)
            const board = BOARD_MAPS[mapId]
            for (const railroad of board.railroads) {
                expect(state.railroads[railroad.id]).toEqual({
                    status: railroad.starting ? 'available' : 'unavailable'
                })
                expect(state.shares[railroad.id]).toEqual({ charterFlipped: false })
            }
            expect(Object.keys(state.railroads)).toHaveLength(board.railroads.length)
        }
    )

    it('forces the first charter on the Southern US only (rules-interpretations: Maps and their starting railroads)', () => {
        expect(freshState(4, 'south').firstCharterForced).toBe(true)
        expect(freshState(4, 'france').firstCharterForced).toBe(false)
        expect(freshState(4, 'germany').firstCharterForced).toBe(false)
    })

    it.each(MAP_IDS)(
        'records no extra starter on %s while no railroad outside the starting set is listed (rules-interpretations: Maps and their starting railroads)',
        (mapId) => {
            expect(freshState(4, mapId)).not.toHaveProperty('extraStarterId')
        }
    )

    it('keeps the seat colours apart from the six railroad colours', () => {
        const railroadColours = ['green', 'yellow', 'red', 'blue', 'black', 'purple']
        for (const color of GulfMobileOhioRuntime.playerColors) {
            expect(railroadColours).not.toContain(color)
        }
    })
})
