import { describe, expect, it } from 'vitest'
import { GameState } from '@tabletop/common'
import { DALLAS, GALVESTON } from '../components/map.js'
import { RAILROAD_IDS, RailroadId } from '../components/railroads.js'
import { Decision } from '../components/rules.js'
import { Table } from '../testing/table.js'
import { addShare } from './network.js'
import { HydratedTexasPacificGameState, TexasPacificGameStateValidator } from './gameState.js'

function freshState() {
    return new Table(4).state
}

describe('the game state', () => {
    it('round-trips a fresh game through hydrate and dehydrate', () => {
        const state = freshState()
        const hydrated = new HydratedTexasPacificGameState(structuredClone(state))
        expect(hydrated.dehydrate()).toEqual(state)
        expect(new HydratedTexasPacificGameState(hydrated.dehydrate()).dehydrate()).toEqual(state)
    })

    it('round-trips a game in play: holdings, track, Ranch markers and a railroad gone West', () => {
        const table = new Table(4)
        table.edit((state) => {
            const [dana, rhys] = state.seatOrder
            const ghh = state.railroad(RailroadId.GHH)
            addShare(ghh, dana)
            addShare(ghh, rhys)
            ghh.treasury = 7
            ghh.track.push('houston')
            const tp = state.railroad(RailroadId.TP)
            tp.track.push(DALLAS)
            tp.wentWest = true
            state.getPlayerState(dana).ranches = 2
            state.getPlayerState(dana).cash -= 7
            state.ranchesOnMap.splice(0, 2)
            state.decisions[Decision.Ranch] = 2
            state.trackDecision = { railroadId: RailroadId.GHH, built: ['houston'] }
        })
        const state = table.state
        expect(TexasPacificGameStateValidator.Check(state)).toBe(true)
        expect(new HydratedTexasPacificGameState(structuredClone(state)).dehydrate()).toEqual(state)
    })

    it('passes the canonical validator when fresh', () => {
        expect(TexasPacificGameStateValidator.Check(freshState())).toBe(true)
    })

    it('rejects a railroad the game does not have', () => {
        const state = freshState()
        const malformed = {
            ...state,
            railroads: [...state.railroads, { ...state.railroads[0], id: 'Erie' }]
        }
        expect(TexasPacificGameStateValidator.Check(malformed)).toBe(false)
    })

    it('rejects a player without cash or a Ranch marker count', () => {
        const state = freshState()
        const withoutCash = {
            ...state,
            players: state.players.map(({ playerId, color, ranches }) => ({
                playerId,
                color,
                ranches
            }))
        }
        const withoutRanches = {
            ...state,
            players: state.players.map(({ playerId, color, cash }) => ({ playerId, color, cash }))
        }
        expect(TexasPacificGameStateValidator.Check(withoutCash)).toBe(false)
        expect(TexasPacificGameStateValidator.Check(withoutRanches)).toBe(false)
    })

    it('rejects a Decision marker past End', () => {
        const state = freshState()
        for (const [decision, pastEnd] of [
            [Decision.Stock, 4],
            [Decision.Ranch, 5],
            [Decision.Track, 6]
        ] as const) {
            const malformed = { ...state, decisions: { ...state.decisions, [decision]: pastEnd } }
            expect(TexasPacificGameStateValidator.Check(malformed)).toBe(false)
        }
    })

    it('rejects negative cash, also when hydrating', () => {
        const state = freshState()
        const malformed = {
            ...state,
            players: state.players.map((player) => ({ ...player, cash: -1 }))
        }
        expect(TexasPacificGameStateValidator.Check(malformed)).toBe(false)
        expect(() => new HydratedTexasPacificGameState(malformed)).toThrow()
    })

    it('keeps one record per railroad, found by its id', () => {
        const hydrated = new Table(4).hydrated
        expect(hydrated.railroads.map((railroad) => railroad.id)).toEqual(RAILROAD_IDS)
        expect(hydrated.railroad(RailroadId.GHH).track).toEqual([GALVESTON])
    })

    it('keys certificate holdings by playerId', () => {
        const table = new Table(4)
        const hydrated = table.hydrated
        const [first] = hydrated.seatOrder
        addShare(hydrated.railroad(RailroadId.GHH), first)
        addShare(hydrated.railroad(RailroadId.GHH), first)
        const reloaded = new HydratedTexasPacificGameState(hydrated.dehydrate())
        expect(reloaded.railroad(RailroadId.GHH).shares).toEqual({ [first]: 2 })
        expect(table.game.players.map((player) => player.id)).toContain(first)
    })

    it('derives the T&P closed until it has its Dallas cube', () => {
        const hydrated = new Table(4).hydrated
        expect(hydrated.isOpen(RailroadId.TP)).toBe(false)
        expect(hydrated.isOpen(RailroadId.KATY)).toBe(true)
        hydrated.railroad(RailroadId.TP).track.push(DALLAS)
        expect(hydrated.isOpen(RailroadId.TP)).toBe(true)
    })

    it('derives the round from the General Dividends paid: round 1 before any', () => {
        const hydrated = new Table(4).hydrated
        expect(hydrated.round()).toBe(1)
        hydrated.rounds.startRound(0)
        expect(hydrated.round()).toBe(1)
        hydrated.rounds.endRound(5)
        expect(hydrated.round()).toBe(2)
    })

    it('stores nothing derived: no income, cubes left, occupants, minimum bid or ranches taken', () => {
        const state = freshState()
        const titleKeys = Object.keys(state).filter((key) => !(key in GameState.properties))
        expect(titleKeys.sort()).toEqual([
            'decisions',
            'firstBidderId',
            'railroads',
            'ranchesOnMap',
            'rounds',
            'shareAuction'
        ])
        for (const railroad of state.railroads) {
            expect(Object.keys(railroad).sort()).toEqual([
                'id',
                'shares',
                'track',
                'treasury',
                'wentWest'
            ])
        }
        for (const player of state.players) {
            expect(Object.keys(player).sort()).toEqual(['cash', 'color', 'playerId', 'ranches'])
        }
    })

    it('has no bank balance that could run out (rulings: the bank is unlimited)', () => {
        expect(Object.keys(freshState())).not.toContain('bank')
    })
})
