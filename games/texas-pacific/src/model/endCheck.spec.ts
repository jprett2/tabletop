import { describe, expect, it } from 'vitest'
import { DALLAS, HexKind, MAP_HEXES } from '../components/map.js'
import { RailroadId, buildableCubes, railroadDefinition } from '../components/railroads.js'
import { Table, holdings } from '../testing/table.js'
import { EndCondition, endConditions, railroadsOutOfTrack, railroadsSoldOut } from './endCheck.js'
import type { HydratedTexasPacificGameState } from './gameState.js'

const PLAIN_HEXES = MAP_HEXES.filter((hex) => hex.kind === HexKind.Plain).map((hex) => hex.id)

function fresh(): HydratedTexasPacificGameState {
    return new Table(4).hydrated
}

function buildAllTrack(state: HydratedTexasPacificGameState, railroadId: RailroadId) {
    state.railroad(railroadId).track.push(...PLAIN_HEXES.slice(0, buildableCubes(railroadId)))
}

function sellOut(state: HydratedTexasPacificGameState, railroadId: RailroadId) {
    const seats = state.seatOrder
    const holders = Array.from(
        { length: railroadDefinition(railroadId).shares },
        (_, index) => seats[index % seats.length] ?? ''
    )
    state.railroad(railroadId).shares = holdings(...holders)
}

function endRounds(state: HydratedTexasPacificGameState, count: number) {
    for (let round = 0; round < count; round++) {
        state.rounds.startRound(round * 10)
        state.rounds.endRound(round * 10 + 9)
    }
}

describe('the end check (End of game)', () => {
    it('finds nothing at the start', () => {
        expect(endConditions(fresh())).toEqual([])
    })

    it('holds once three railroads have built all their track', () => {
        const state = fresh()
        buildAllTrack(state, RailroadId.GHH)
        buildAllTrack(state, RailroadId.KATY)
        expect(endConditions(state)).toEqual([])
        buildAllTrack(state, RailroadId.MP)
        expect(railroadsOutOfTrack(state)).toBe(3)
        expect(endConditions(state)).toEqual([EndCondition.TrackBuilt])
    })

    it('counts a railroad gone West as out of track (rulings: a railroad gone West and the end)', () => {
        const state = fresh()
        buildAllTrack(state, RailroadId.GHH)
        buildAllTrack(state, RailroadId.KATY)
        state.railroad(RailroadId.SP).wentWest = true
        expect(railroadsOutOfTrack(state)).toBe(3)
        expect(endConditions(state)).toEqual([EndCondition.TrackBuilt])
    })

    it('does not count a railroad merely out of money, nor the T&P before it opens (rulings: a railroad gone West and the end)', () => {
        const state = fresh()
        buildAllTrack(state, RailroadId.GHH)
        buildAllTrack(state, RailroadId.KATY)
        state.railroad(RailroadId.MP).treasury = 0
        expect(state.isOpen(RailroadId.TP)).toBe(false)
        expect(railroadsOutOfTrack(state)).toBe(2)
        expect(endConditions(state)).toEqual([])
    })

    it('holds once four railroads have every certificate held, the T&P counting once open', () => {
        const state = fresh()
        sellOut(state, RailroadId.GHH)
        sellOut(state, RailroadId.KATY)
        sellOut(state, RailroadId.MP)
        expect(endConditions(state)).toEqual([])
        state.railroad(RailroadId.TP).track = [DALLAS]
        sellOut(state, RailroadId.TP)
        expect(railroadsSoldOut(state)).toBe(4)
        expect(endConditions(state)).toEqual([EndCondition.SharesSold])
    })

    it('holds once 7 or fewer Ranch markers are left on the map', () => {
        const state = fresh()
        state.ranchesOnMap = state.ranchesOnMap.slice(0, 8)
        expect(endConditions(state)).toEqual([])
        state.ranchesOnMap = state.ranchesOnMap.slice(0, 7)
        expect(endConditions(state)).toEqual([EndCondition.RanchesTaken])
    })

    it('holds once 8 rounds have been played', () => {
        const state = fresh()
        endRounds(state, 7)
        state.rounds.startRound(70)
        expect(endConditions(state)).toEqual([])
        state.rounds.endRound(79)
        expect(endConditions(state)).toEqual([EndCondition.RoundsPlayed])
    })

    it('lists every condition that holds', () => {
        const state = fresh()
        state.ranchesOnMap = []
        endRounds(state, 8)
        expect(endConditions(state)).toEqual([EndCondition.RanchesTaken, EndCondition.RoundsPlayed])
    })
})
