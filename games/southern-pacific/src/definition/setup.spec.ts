import { describe, expect, it } from 'vitest'
import { GameEngine } from '@tabletop/common'
import { RailroadId } from '../maps/types.js'
import { AuctionKind } from '../model/auction.js'
import { HydratedSpGameState } from '../model/gameState.js'
import { RAILROAD_ORDER, RAILROADS } from '../model/railroads.js'
import { MASTER_SEED, SEATS, createGame, startGame } from '../testing/games.js'
import { SpRuntime } from './runtime.js'
import { MachineState } from './states.js'

const STARTING_CASH = { 3: 33, 4: 25, 5: 20 }

describe.each([3, 4, 5] as const)('setup with %i players', (count) => {
    const state = new HydratedSpGameState(startGame(count))

    it(`gives every player $${STARTING_CASH[count]}`, () => {
        expect(state.players).toHaveLength(count)
        expect(state.players.map((player) => player.cash)).toEqual(
            Array(count).fill(STARTING_CASH[count])
        )
    })

    it('gives every player a different colour, none of them a railroad’s', () => {
        const colors = state.players.map((player) => player.color)
        expect(new Set(colors).size).toBe(count)
        for (const railroad of RAILROADS) {
            expect(colors).not.toContain(railroad.color)
        }
    })

    it('leaves every share unsold, every treasury empty and every link free', () => {
        expect(state.railroads.map((railroad) => railroad.id)).toEqual(RAILROAD_ORDER)
        for (const railroad of state.railroads) {
            expect(railroad.treasury).toBe(0)
            expect(railroad.owners).toEqual([])
            expect(railroad.presidentId).toBeUndefined()
            expect(state.unsoldShares(railroad.id)).toBe(5)
        }
        expect(state.links).toEqual([])
    })

    it('starts every railroad on $3 of income, from its home city', () => {
        for (const railroadId of RAILROAD_ORDER) {
            expect(state.income(railroadId)).toBe(3)
            expect([...state.reach(railroadId)]).toEqual([state.map.home(railroadId)])
        }
    })

    it('stores the start player, the first seat in the turn order', () => {
        expect(SEATS).toContain(state.startPlayerId)
        expect(state.startPlayerId).toBe(state.turnManager.turnOrder[0])
    })

    it('opens the initial auction of the SP, with the start player to bid first', () => {
        expect(state.machineState).toBe(MachineState.InitialAuction)
        expect(state.auction?.kind).toBe(AuctionKind.InitialAuction)
        expect(state.auction?.railroadId).toBe(RailroadId.SP)
        expect(state.auction?.bidding.auctioneerId).toBe(state.startPlayerId)
        expect(state.bidding().remainingPlayerIds).toHaveLength(count)
        expect(state.bidding().currentBidderId).toBe(state.startPlayerId)
        expect(state.activePlayerIds).toEqual([state.startPlayerId])
        expect(state.smallestBid()).toBe(0)
    })

    it('has no round, operation, sale or Bull Market under way yet', () => {
        expect(state.roundManager.series).toEqual([])
        expect(state.bullMarketHolderId).toBeUndefined()
        expect(state.operation).toBeUndefined()
        expect(state.sale).toBeUndefined()
    })

    it('starts the start player’s turn, in which they open the SP’s auction', () => {
        expect(state.turnManager.series).toEqual([
            { type: 'turn', playerId: state.startPlayerId, start: 0 }
        ])
    })
})

describe('the start player (rules interpretations: who starts the initial auctions)', () => {
    it('is the same for the same seed', () => {
        expect(startGame(4).startPlayerId).toBe(startGame(4).startPlayerId)
    })

    it('is drawn at random from the public stream: different seeds start different players', () => {
        const seeds = Array.from({ length: 12 }, (_, index) =>
            MASTER_SEED.slice(0, -2).concat(index.toString(16).padStart(2, '0'))
        )
        const starters = new Set(seeds.map((seed) => startGame(4, seed).startPlayerId))
        expect(starters.size).toBeGreaterThan(1)
    })

    it('is the player in the first assigned starting position', () => {
        const engine = new GameEngine(SpRuntime)
        const game = createGame(4)
        const playerIds = ['tovah', 'ann', 'dana', 'rhys']
        const { initialState } = engine.startGame(game, {
            masterSeed: MASTER_SEED,
            startingPositions: { playerIds }
        })
        expect(initialState.startPlayerId).toBe('tovah')
        expect(initialState.turnManager.turnOrder).toEqual(playerIds)
        expect(initialState.activePlayerIds).toEqual(['tovah'])
    })
})
