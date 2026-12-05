import { describe, expect, it } from 'vitest'
import {
    ActionType,
    coloradoBoard,
    isCloseMines,
    legalPlacements
} from '@tabletop/colorado-midland'
import { grownTrack } from '@tabletop/colorado-midland/testing'
import {
    act,
    edited,
    hydrated,
    playRound,
    refillAll,
    setUpTable,
    startTable
} from '$lib/testing/sessionHarness.js'
import { stepOf, stepsBetween } from '$lib/testing/transitionSteps.js'
import {
    bigBonusOf,
    closingOf,
    countSteps,
    cubeChanges,
    locomotiveOf,
    placedClaimOf,
    scoringOf,
    takeoverOf,
    vpChanges
} from './plan.js'

const board = coloradoBoard()

describe('what a state change shows, from the session views', () => {
    it('drops the start cube of the first railroad on its city, and takes it off again backwards', () => {
        const before = startTable()
        const after = act(before, {
            type: ActionType.ChooseFirstRailroad,
            railroadId: 'railroad.blue'
        })
        const { from, to } = stepOf(before, after, ActionType.ChooseFirstRailroad)
        const denver = board.cityHexId('denver')
        expect(cubeChanges(from, to)).toEqual({
            arriving: [{ hexId: denver, railroadId: 'railroad.blue' }],
            leaving: []
        })
        expect(cubeChanges(to, from)).toEqual({
            arriving: [],
            leaving: [{ hexId: denver, railroadId: 'railroad.blue' }]
        })
    })

    it('reads a Big Bonus from the placement’s record: the district hex and each payee', () => {
        let table = setUpTable()
        const top = hydrated(table).mineTrack[0]
        if (!top) throw Error('No mine at the top')
        const districtHex = board.districtHexId(top.districtId)
        const [beside] = board.adjacentHexIds(districtHex)
        table = act(
            edited(table, (state) => {
                state.track = { ...state.track, [beside]: ['railroad.blue'] }
            }),
            { type: ActionType.Build }
        )
        const built = act(table, {
            type: ActionType.BuildTrack,
            railroadId: 'railroad.blue',
            hexId: districtHex
        })
        const { from, to, action } = stepOf(table, built, ActionType.BuildTrack)
        const bonus = bigBonusOf(action)
        expect(bonus?.hexId).toBe(districtHex)
        expect(bonus?.playerIds).toContain(top.playerId)
        expect(cubeChanges(from, to).arriving).toEqual([
            { hexId: districtHex, railroadId: 'railroad.blue' }
        ])
        // Each payee's VP is the change the "+1" lands on.
        expect(
            vpChanges(from, to)
                .map((change) => change.playerId)
                .toSorted()
        ).toEqual([...new Set(bonus?.playerIds)].toSorted())
    })

    it('reads no Big Bonus from a placement that paid none, nor from another action', () => {
        const table = act(setUpTable(), { type: ActionType.Build })
        const { action } = stepsBetween(setUpTable(), table)[0] ?? {}
        expect(bigBonusOf(action)).toBeUndefined()
    })

    it('pulses the scoring rows top to bottom, only those that scored, each with its owner and score', () => {
        const before = setUpTable()
        const after = playRound(before)
        const { from, to, action } = stepOf(before, after, ActionType.ScoreMines)
        const rows = scoringOf(action)
        expect(rows.map((row) => row.position)).toEqual(
            rows.map((row) => row.position).toSorted((a, b) => a - b)
        )
        expect(rows.every((row) => row.vp > 0)).toBe(true)
        for (const row of rows) {
            expect(from.mineTrack[row.position]?.playerId).toBe(row.playerId)
        }
        // The VP the rows send add up to each seat's change.
        for (const change of vpChanges(from, to)) {
            const sent = rows
                .filter((row) => row.playerId === change.playerId)
                .reduce((total, row) => total + row.vp, 0)
            expect(sent, change.playerId).toBe(change.to - change.from)
        }
    })

    it('fades the closed rows and slides each staying mine up to the position the engine gives it', () => {
        const before = setUpTable()
        const after = playRound(before)
        const { from, to, action } = stepOf(before, after, ActionType.CloseMines)
        if (!isCloseMines(action) || !action.metadata) throw Error('No closing recorded')
        const { closed, moves } = closingOf(from, action)
        expect(closed).toEqual(
            action.metadata.closed.map((mine) => mine.position).toSorted((a, b) => a - b)
        )
        expect(moves.length).toBeGreaterThan(0)
        for (const move of moves) {
            expect(move.to).toBeLessThan(move.from)
            expect(to.mineTrack[move.to]?.mineId).toBe(from.mineTrack[move.from]?.mineId)
        }
        for (const position of closed) {
            const mineId = from.mineTrack[position]?.mineId
            expect(to.mineTrack.some((mine) => mine?.mineId === mineId)).toBe(false)
        }
    })

    it('slides a placed claim to the position its record names', () => {
        const before = playRound(setUpTable())
        const after = refillAll(before)
        const steps = stepsBetween(before, after).filter(
            (step) => step.action.type === ActionType.PlaceClaim
        )
        expect(steps.length).toBeGreaterThan(0)
        for (const { to, action } of steps) {
            const placed = placedClaimOf(action)
            expect(placed).toBeDefined()
            expect(to.mineTrack[placed?.position ?? -1]?.districtId).toBe(placed?.districtId)
            expect(to.mineTrack[placed?.position ?? -1]?.playerId).toBe(placed?.playerId)
        }
    })

    it('moves the Locomotive to the next First Player at the round’s end, and each chip to its new place', () => {
        const before = playRound(setUpTable())
        const after = refillAll(before)
        const { from, to, action } = stepOf(before, after, ActionType.EndRound)
        const pass = locomotiveOf(from, to, action)
        expect(pass?.fromPlayerId).toBe(from.turnManager.turnOrder[0])
        expect(pass?.toPlayerId).toBe(to.turnManager.turnOrder[0])
        for (const seat of pass?.seats ?? []) {
            expect(to.turnManager.turnOrder[seat.to]).toBe(seat.playerId)
            expect(from.turnManager.turnOrder[seat.from]).toBe(seat.playerId)
        }
        expect(locomotiveOf(from, to, undefined)).toBeUndefined()
    })

    it('folds a colour group taken over into the railroad that took it', () => {
        const table = setUpTable()
        const grown = grownTrack(board, hydrated(table), 'railroad.blue', 30)
        let building = act(
            edited(table, (state) => {
                state.track = grown
            }),
            { type: ActionType.Build }
        )
        // Blue's last cube, wherever it may go.
        const state = hydrated(building)
        const placement = legalPlacements(board, state, state.building?.pointsLeft ?? 0).find(
            (candidate) => candidate.railroadId === 'railroad.blue'
        )?.hexId
        if (!placement) throw Error('Blue has nowhere to go')
        building = act(building, {
            type: ActionType.BuildTrack,
            railroadId: 'railroad.blue',
            hexId: placement
        })
        const taken = act(building, { type: ActionType.TakeOverGroup, groupId: 'railroad.green' })
        const { action } = stepOf(building, taken, ActionType.TakeOverGroup)
        expect(takeoverOf(action)).toEqual({
            groupId: 'railroad.green',
            railroadId: 'railroad.blue'
        })
    })

    it('counts a figure up one point a step, at most twelve steps, ending on the new value', () => {
        expect(countSteps(5, 6)).toEqual([{ value: 6, at: 1 }])
        expect(countSteps(5, 5)).toEqual([])
        const long = countSteps(10, 40)
        expect(long).toHaveLength(12)
        expect(long.at(-1)).toEqual({ value: 40, at: 1 })
        expect(long.map((step) => step.value)).toEqual(
            long.map((step) => step.value).toSorted((a, b) => a - b)
        )
    })
})
