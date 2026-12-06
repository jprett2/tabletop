import { describe, expect, it } from 'vitest'
import { Color } from '@tabletop/common'
import { HexKind, MAP_HEXES } from '../components/map.js'
import { RAILROADS, RailroadId, railroadDefinition } from '../components/railroads.js'
import { DECISIONS } from '../components/rules.js'
import { HydratedTexasPacificGameState, ShareAuctionKind } from '../model/gameState.js'
import { occupants, railroadIncome } from '../model/network.js'
import { minimumBid } from '../model/shareAuction.js'
import { Table, createGame, engine } from '../testing/table.js'
import { MachineState } from './states.js'

const RAILROAD_COLORS: readonly Color[] = RAILROADS.map((railroad) => railroad.color)
const OPEN_AT_SETUP = [RailroadId.GHH, RailroadId.KATY, RailroadId.MP, RailroadId.SP]

describe.each([
    { players: 2, cash: 60 },
    { players: 3, cash: 40 },
    { players: 4, cash: 30 },
    { players: 5, cash: 24 },
    { players: 6, cash: 20 }
])('setting up $players players (Setup)', ({ players, cash }) => {
    const table = new Table(players)
    const state = table.hydrated

    it(`gives each player $${cash} and no Ranch marker`, () => {
        expect(state.players).toHaveLength(players)
        expect(state.players.map((player) => player.cash)).toEqual(Array(players).fill(cash))
        expect(state.players.map((player) => player.ranches)).toEqual(Array(players).fill(0))
    })

    it('seats the players in the turn order', () => {
        expect(state.seatOrder).toEqual(state.turnManager.turnOrder)
        expect([...state.seatOrder].sort()).toEqual(
            table.game.players.map((player) => player.id).sort()
        )
    })

    it('gives every player a colour of their own that no railroad uses', () => {
        const colors = state.players.map((player) => player.color)
        expect(new Set(colors).size).toBe(players)
        expect(colors.filter((color) => RAILROAD_COLORS.includes(color))).toEqual([])
    })

    it('puts the GH&H, Katy, MP and SP each in its start city alone, at incomes of $3, $4, $5 and $6', () => {
        for (const id of OPEN_AT_SETUP) {
            const startHexId = railroadDefinition(id).startHexId
            expect(state.isOpen(id)).toBe(true)
            expect(state.railroad(id).track).toEqual([startHexId])
            expect(occupants(state, startHexId)).toEqual([id])
        }
        expect(OPEN_AT_SETUP.map((id) => railroadIncome(state, id))).toEqual([3, 4, 5, 6])
    })

    it('keeps the T&P closed, with no track and no income', () => {
        expect(state.isOpen(RailroadId.TP)).toBe(false)
        expect(state.railroad(RailroadId.TP).track).toEqual([])
        expect(railroadIncome(state, RailroadId.TP)).toBe(0)
    })

    it('leaves every certificate unsold, every treasury empty and no railroad gone West', () => {
        for (const railroad of state.railroads) {
            expect(railroad.shares).toEqual({})
            expect(railroad.treasury).toBe(0)
            expect(railroad.wentWest).toBe(false)
        }
    })

    it('puts a Ranch marker on each of the 22 ranch hexes', () => {
        expect(state.ranchesOnMap).toHaveLength(22)
        expect([...state.ranchesOnMap].sort()).toEqual(
            MAP_HEXES.filter((hex) => hex.kind === HexKind.Ranch)
                .map((hex) => hex.id)
                .sort()
        )
    })

    it('puts all three Decision markers on Start and the round marker on 1', () => {
        for (const decision of DECISIONS) {
            expect(state.decisions[decision]).toBe(0)
        }
        expect(state.round()).toBe(1)
        expect(state.rounds.series).toEqual([])
        expect(state.trackDecision).toBeUndefined()
    })

    it('stores the drawn first bidder, who opens the GH&H auction (rulings: the first bidder)', () => {
        expect(state.seatOrder).toContain(state.firstBidderId)
        expect(state.machineState).toBe(MachineState.ShareBidding)
        expect(state.shareAuction?.kind).toBe(ShareAuctionKind.Initial)
        expect(state.shareAuction?.railroadId).toBe(RailroadId.GHH)
        expect(state.shareAuction?.bidding.auctioneerId).toBe(state.firstBidderId)
        expect(state.bidding().currentBidderId).toBe(state.firstBidderId)
        expect(state.activePlayerIds).toEqual([state.firstBidderId])
    })

    it('asks at least $3, the GH&H’s income, for its first certificate (Initial auctions)', () => {
        expect(minimumBid(state, RailroadId.GHH)).toBe(3)
    })
})

describe('the first bidder (Initial auctions)', () => {
    it('is drawn from the game’s random stream: the same for a seed, not always the first seat', () => {
        const start = (seed: number) =>
            new HydratedTexasPacificGameState(
                engine.startGame(createGame(4), {
                    masterSeed: seed.toString(16).padStart(32, '0')
                }).initialState
            )
        const draws = Array.from({ length: 12 }, (_, index) => start(index + 1))
        for (const [index, state] of draws.entries()) {
            expect(start(index + 1).firstBidderId).toBe(state.firstBidderId)
        }
        const seatIndexes = new Set(
            draws.map((state) => state.seatOrder.indexOf(state.firstBidderId))
        )
        expect(seatIndexes.size).toBeGreaterThan(1)
    })
})
