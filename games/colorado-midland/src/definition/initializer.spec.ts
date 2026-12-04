import { describe, expect, it } from 'vitest'
import { CLAIMS_PER_DISTRICT, claimCount, totalClaims } from '../data/claims.js'
import { DISTRICT_IDS } from '../data/coloradoMap.js'
import {
    CLAIMS_DEALT,
    CLAIMS_SET_ASIDE,
    MINE_TRACK_LENGTH,
    PLAYER_COUNTS
} from '../data/playerCounts.js'
import {
    CURRENT_COLORADO_MIDLAND_REVISION,
    HydratedColoradoMidlandGameState
} from '../model/gameState.js'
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
        'gives each of %i players no victory points and a seat colour',
        (playerCount) => {
            const state = freshState(playerCount)
            expect(state.players.map((player) => player.playerId)).toEqual(seatIds(playerCount))
            for (const player of state.players) {
                expect(player.vp).toBe(0)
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
            expect(state.discards).toEqual({})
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

    it('draws the First Player at random from the public stream when no order is assigned (Setup)', () => {
        const firstPlayers = MASTER_SEEDS.map(
            (seed) => unassigned(4, seed).turnManager.turnOrder[0]
        )
        expect(new Set(firstPlayers).size).toBeGreaterThan(1)
        for (const [index, seed] of MASTER_SEEDS.entries()) {
            const state = unassigned(4, seed)
            expect(state.turnManager.turnOrder[0]).toBe(firstPlayers[index])
            expect(state.activePlayerIds).toEqual([firstPlayers[index]])
            expect(state.turnManager.currentTurn()?.playerId).toBe(firstPlayers[index])
        }
    })
})

const MASTER_SEEDS = [
    '0123456789abcdef0123456789abcdef',
    'fedcba9876543210fedcba9876543210',
    '00112233445566778899aabbccddeeff',
    'ffeeddccbbaa99887766554433221100',
    '0f1e2d3c4b5a69788796a5b4c3d2e1f0',
    'a0b1c2d3e4f5061728394a5b6c7d8e9f'
]

function unassigned(playerCount: number, seed: string): HydratedColoradoMidlandGameState {
    const { initialState } = engine.startGame(createGame(playerCount), { masterSeed: seed })
    return new HydratedColoradoMidlandGameState(initialState)
}

function dealOf(state: HydratedColoradoMidlandGameState) {
    return {
        holdings: Object.fromEntries(
            state.players.map((player) => [player.playerId, player.holdings])
        ),
        setAside: state.setAside
    }
}

describe('the deal (Setup)', () => {
    it.each(PLAYER_COUNTS)(
        'deals each of %i players their share of the claims and sets five aside',
        (playerCount) => {
            const state = freshState(playerCount)
            for (const player of state.players) {
                expect(totalClaims(player.holdings)).toBe(CLAIMS_DEALT[playerCount])
            }
            expect(totalClaims(state.setAside)).toBe(CLAIMS_SET_ASIDE)
        }
    )

    it.each(PLAYER_COUNTS)(
        'deals every claim exactly once, to a Holding or the set-aside five (%i players)',
        (playerCount) => {
            const state = freshState(playerCount)
            const piles = [...state.players.map((player) => player.holdings), state.setAside]
            for (const districtId of DISTRICT_IDS) {
                const dealt = piles.reduce((sum, pile) => sum + claimCount(pile, districtId), 0)
                expect(dealt).toBe(CLAIMS_PER_DISTRICT[districtId])
            }
        }
    )

    it.each(PLAYER_COUNTS)('gives the same deal for the same seed (%i players)', (playerCount) => {
        expect(dealOf(freshState(playerCount))).toEqual(dealOf(freshState(playerCount)))
    })

    it('gives another deal for another seed', () => {
        const deals = MASTER_SEEDS.map((seed) => JSON.stringify(dealOf(unassigned(4, seed))))
        expect(new Set(deals).size).toBe(MASTER_SEEDS.length)
    })

    it('shuffles from the protected stream, so the public draw of the First Player leaves the deal alone', () => {
        const assigned = freshState(4)
        const drawn = unassigned(4, masterSeed)
        expect(assigned.protectedPrng?.invocations).toBeGreaterThan(0)
        expect(drawn.setAside).toEqual(assigned.setAside)
        const holdings = (state: HydratedColoradoMidlandGameState) =>
            state.players.map((player) => JSON.stringify(player.holdings)).toSorted()
        expect(holdings(drawn)).toEqual(holdings(assigned))
    })

    it('keeps each Holding as counts by district, since the claims of a district are alike', () => {
        for (const player of freshState(5).players) {
            for (const [districtId, count] of Object.entries(player.holdings)) {
                expect(DISTRICT_IDS).toContain(districtId)
                expect(count).toBeGreaterThan(0)
            }
        }
    })
})
