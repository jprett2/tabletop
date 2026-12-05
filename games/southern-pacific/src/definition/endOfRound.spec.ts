import { describe, expect, it } from 'vitest'
import { ActionSource, GameResult, assertExists, validateGameResult } from '@tabletop/common'
import { RailroadId } from '../maps/types.js'
import { SHARES_PER_RAILROAD } from '../model/economy.js'
import { RAILROAD_ORDER } from '../model/railroads.js'
import { firstRound } from '../testing/initialAuctions.js'
import { finishRound, isOperating, placeEveryCube, playPlainly } from '../testing/rounds.js'
import { playerData, railroadData, type Table } from '../testing/table.js'
import { ActionType } from './actions.js'
import { SpProgression } from './progression.js'
import { SpRuntime } from './runtime.js'
import { MachineState } from './states.js'

// The first round after the four-player opening (Presidents: SP and SLSF Tovah, T&P Dana, MP
// and GH&H Rhys, MKT Ann), with each player's cash as given.
function tableWithCash(cash: Record<string, number>): Table {
    const table = firstRound()
    table.setUp((state) => {
        for (const [playerId, amount] of Object.entries(cash)) {
            playerData(state, playerId).cash = amount
        }
    })
    return table
}

function spOutOfCubes(cash: Record<string, number>): Table {
    const table = tableWithCash(cash)
    table.setUp((state) => placeEveryCube(state, RailroadId.SP))
    return table
}

function lastOfType(table: Table, type: ActionType) {
    const action = table.actions.findLast((candidate) => candidate.type === type)
    assertExists(action, `No ${type} was played`)
    return action
}

describe('the end check after the Bull Market (rules interpretations: end conditions)', () => {
    it('ends the game after the Bull Market when a railroad has placed all fifteen track cubes, and not before', () => {
        const table = spOutOfCubes({ dana: 30, rhys: 15, ann: 5, tovah: 6 })
        expect(table.hydrated.cubesLeft(RailroadId.SP)).toBe(0)
        playPlainly(table, isOperating(RailroadId.TP, MachineState.OfferingStock))
        expect(table.state.result).toBeUndefined()
        playPlainly(table, (state) => state.machineState === MachineState.BullMarketOffer)
        expect(table.state.result).toBeUndefined()

        finishRound(table)
        const [endRound, endGame] = table.actions.slice(-2)
        expect([endRound.type, endRound.source]).toEqual([ActionType.EndRound, ActionSource.System])
        expect(endRound).toHaveProperty('metadata', {
            round: 1,
            railroadsOutOfCubes: [RailroadId.SP],
            allSharesHeld: false,
            gameEnds: true
        })
        expect([endGame.type, endGame.source]).toEqual([ActionType.EndGame, ActionSource.System])
        expect(table.state.machineState).toBe(MachineState.EndOfGame)
        expect(table.state.result).toBe(GameResult.Win)
        expect(table.state.winningPlayerIds).toEqual(['dana'])
        expect(table.state.activePlayerIds).toEqual([])
        expect(table.validActions('dana')).toEqual([])
    })

    it('ends the game after the Bull Market when players hold all thirty shares, with no cube shortage', () => {
        const table = tableWithCash({ dana: 30, rhys: 15, ann: 5, tovah: 6 })
        table.setUp((state) => {
            for (const railroadId of RAILROAD_ORDER) {
                const railroad = railroadData(state, railroadId)
                const presidentId = railroad.presidentId
                assertExists(presidentId, `The ${railroadId} has a President`)
                railroad.owners = Array.from({ length: SHARES_PER_RAILROAD }, () => presidentId)
            }
        })
        expect(table.validActions('tovah')).toEqual([ActionType.SkipStep])

        finishRound(table)
        const types = table.actions.slice(-3).map((action) => action.type)
        expect(types).toEqual([
            ActionType.AwardBullMarketCard,
            ActionType.EndRound,
            ActionType.EndGame
        ])
        expect(lastOfType(table, ActionType.EndRound)).toHaveProperty('metadata', {
            round: 1,
            railroadsOutOfCubes: [],
            allSharesHeld: true,
            gameEnds: true
        })
        expect(table.state.machineState).toBe(MachineState.EndOfGame)
        expect(table.state.winningPlayerIds).toEqual(['dana'])
    })

    it('starts the next round with the SP when neither condition holds', () => {
        const table = firstRound()
        finishRound(table)
        const endRound = lastOfType(table, ActionType.EndRound)
        expect(endRound).toHaveProperty('metadata', {
            round: 1,
            railroadsOutOfCubes: [],
            allSharesHeld: false,
            gameEnds: false
        })
        expect(table.actions.at(-1)).toBe(endRound)
        expect(table.state.result).toBeUndefined()
        expect(table.state.machineState).toBe(MachineState.OfferingStock)
        expect(table.state.operation).toEqual({ railroadId: RailroadId.SP, built: 0, bought: 0 })
        expect(table.state.activePlayerIds).toEqual(['tovah'])
        const nextIndex = table.state.actionCount
        expect(table.state.roundManager.series).toEqual([
            expect.objectContaining({ number: 1, end: nextIndex }),
            { type: 'round', number: 2, start: nextIndex }
        ])
        const [skip] = table.play('tovah', { type: ActionType.SkipStep, railroadId: RailroadId.SP })
        expect(skip).toMatchObject({ metadata: { round: 2 } })
    })

    it('does not end the game when a railroad that placed all fifteen cubes sold a link back before the check', () => {
        const table = spOutOfCubes({})
        playPlainly(table, isOperating(RailroadId.GHH, MachineState.BuildingTrack))
        const linkId = table.hydrated
            .buyableLinks(RailroadId.GHH)
            .find((candidate) => table.hydrated.linkOwner(candidate) === RailroadId.SP)
        assertExists(linkId, 'The GH&H can buy one of the SP’s links')
        table.play('rhys', {
            type: ActionType.OfferPurchase,
            railroadId: RailroadId.GHH,
            linkId,
            price: 0
        })
        table.play('tovah', { type: ActionType.AcceptOffer })
        expect(table.hydrated.linkOwner(linkId)).toBe(RailroadId.GHH)
        expect(table.hydrated.cubesLeft(RailroadId.SP)).toBe(1)

        finishRound(table)
        expect(lastOfType(table, ActionType.EndRound)).toMatchObject({
            metadata: {
                railroadsOutOfCubes: [],
                gameEnds: false
            }
        })
        expect(table.state.result).toBeUndefined()
        expect(table.state.machineState).toBe(MachineState.OfferingStock)
    })
})

describe('the winner (rules interpretations: final ties)', () => {
    it('gives a tie on the most cash to the Bull Market card holder when the holder is tied', () => {
        const table = spOutOfCubes({ dana: 20, rhys: 20, ann: 20, tovah: 20 })
        finishRound(table)
        expect(table.state.bullMarketHolderId).toBe('tovah')
        expect(table.state.winningPlayerIds).toEqual(['tovah'])
        expect(lastOfType(table, ActionType.EndGame)).toHaveProperty('metadata', {
            round: 1,
            cash: [
                { playerId: 'dana', cash: 20 },
                { playerId: 'rhys', cash: 20 },
                { playerId: 'ann', cash: 20 },
                { playerId: 'tovah', cash: 20 }
            ],
            tiedPlayerIds: ['dana', 'rhys', 'ann', 'tovah'],
            bullMarketHolderId: 'tovah',
            winnerId: 'tovah'
        })
    })

    it('gives a tie the holder is not in to the tied player nearest clockwise from the holder', () => {
        const table = spOutOfCubes({ dana: 10, rhys: 20, ann: 5, tovah: 20 })
        finishRound(table)
        expect(table.state.bullMarketHolderId).toBe('ann')
        expect(table.state.winningPlayerIds).toEqual(['tovah'])
        expect(lastOfType(table, ActionType.EndGame)).toMatchObject({
            metadata: {
                tiedPlayerIds: ['rhys', 'tovah'],
                bullMarketHolderId: 'ann',
                winnerId: 'tovah'
            }
        })
        expect(() => validateGameResult(table.state)).not.toThrow()
    })

    it('scores each player by cash; shares are worth nothing', () => {
        const table = spOutOfCubes({ dana: 30, rhys: 15, ann: 5, tovah: 6 })
        finishRound(table)
        expect(SpRuntime.scoring.finalScores(table.state)).toEqual({
            dana: 30,
            rhys: 15,
            ann: 5,
            tovah: 6
        })
    })
})

describe('progression', () => {
    it('shows the round, the most cubes any railroad has placed and the shares players hold', () => {
        const table = firstRound()
        const progression = new SpProgression()
        expect(progression.progress(table.state)).toEqual({
            fraction: 6 / 30,
            label: 'Round 1 · Cubes 1/15 · Shares 6/30'
        })
        table.setUp((state) => placeEveryCube(state, RailroadId.SP))
        expect(progression.progress(table.state)).toEqual({
            fraction: 1,
            label: 'Round 1 · Cubes 15/15 · Shares 6/30'
        })
        finishRound(table)
        expect(progression.progress(table.state)).toEqual({
            fraction: 1,
            label: 'Round 1 · Cubes 15/15 · Shares 6/30',
            final: true
        })
    })
})
