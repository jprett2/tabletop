import { describe, expect, it } from 'vitest'
import {
    ActionType,
    claimName,
    coloradoBoard,
    isBuildTrack,
    isCloseMines,
    isEndRound,
    isScoreMines,
    legalPlacements,
    type MineOnTrack
} from '@tabletop/colorado-midland'
import type { GameAction } from '@tabletop/common'
import { grownTrack } from '@tabletop/colorado-midland/testing'
import {
    act,
    edited,
    hydrated,
    playRound,
    refillAll,
    setUpTable,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import { playScripted } from '$lib/testing/scriptedPlay.js'
import { districtName } from './style.js'
import { historyRounds, type HistoryRound } from './history.js'

const board = coloradoBoard()

// Seat ids are the seats' names in lower case.
function nameOf(playerId: string): string {
    return playerId.charAt(0).toUpperCase() + playerId.slice(1)
}

function roundsOf(table: PlayedTable): HistoryRound[] {
    return historyRounds(table.actions, nameOf)
}

function texts(round: HistoryRound | undefined): string[] {
    return (round?.lines ?? []).map((line) => line.text)
}

function only<T>(found: T | undefined, what: string): T {
    if (found === undefined) throw Error(`No ${what}`)
    return found
}

function bigBonusPaid(action: GameAction): boolean {
    return isBuildTrack(action) && (action.metadata?.bigBonusPayees ?? []).length > 0
}

// Dana builds into the top mine's district, which pays its Big Bonus, then onto one plain hex.
function bigBonusBuild(): { table: PlayedTable; top: MineOnTrack } {
    let table = setUpTable()
    const top = only(hydrated(table).mineTrack[0] ?? undefined, 'top mine')
    const districtHex = board.districtHexId(top.districtId)
    const [beside] = board.adjacentHexIds(districtHex)
    table = act(
        edited(table, (state) => {
            state.track = { ...state.track, [beside]: ['railroad.blue'] }
        }),
        { type: ActionType.Build }
    )
    table = act(table, {
        type: ActionType.BuildTrack,
        railroadId: 'railroad.blue',
        hexId: districtHex
    })
    const state = hydrated(table)
    const plain = only(
        legalPlacements(board, state, state.building?.pointsLeft ?? 0).find(
            (placement) => board.districtIn(placement.hexId) === undefined
        ),
        'plain placement'
    )
    table = act(table, {
        type: ActionType.BuildTrack,
        railroadId: plain.railroadId,
        hexId: plain.hexId
    })
    return { table, top }
}

describe('the history', () => {
    it('groups setup, then each round by the round its actions record, each action in exactly one line', () => {
        const table = playScripted(bigBonusBuild().table, 3, undefined, (played) =>
            played.actions.some((action) => isEndRound(action))
        )
        expect(table.actions.some((action) => bigBonusPaid(action))).toBe(true)
        const rounds = roundsOf(table)
        expect(rounds.map((round) => round.title)).toEqual(['Setup', 'Round 1', 'Round 2'])
        const described = rounds.flatMap((round) => round.lines.flatMap((line) => line.actionIds))
        expect(described.toSorted()).toEqual(table.actions.map((action) => action.id).toSorted())
    })

    it('reads setup as the first railroad and each claim placed, by its card’s name and position', () => {
        const table = setUpTable()
        const [setup, ...rest] = roundsOf(table)
        expect(rest).toEqual([])
        const placed = hydrated(table).mineTrack.map((mine, position) => {
            const found = only(mine ?? undefined, `mine at ${position + 1}`)
            return `${nameOf(found.playerId)} placed ${districtName(found.districtId)} (${claimName(found.districtId, found.claimNumber)}) at ${position + 1}`
        })
        expect(texts(setup)).toEqual(['Dana started Blue in Denver', ...placed])
        expect(setup.summary).toBe('Blue first · Mine Track filled')
        expect(setup.lines.every((line) => !line.result)).toBe(true)
    })

    it('reads a Build as one line, its railroads with their counts and the districts reached, then each Big Bonus', () => {
        const { table, top } = bigBonusBuild()
        const payees = hydrated(setUpTable())
            .mineTrack.flatMap((mine) =>
                mine?.districtId === top.districtId ? [mine.playerId] : []
            )
            .filter((playerId, index, all) => all.indexOf(playerId) === index)
        const district = districtName(top.districtId)
        expect(texts(roundsOf(table).at(-1))).toEqual([
            `Dana built Blue ×2 · reached ${district}`,
            `Big Bonus, ${district}: ${payees.map((playerId) => `${nameOf(playerId)} +1`).join(', ')}`
        ])
    })

    it('reads a takeover, and a takeover declined with the points left unspent', () => {
        const table = setUpTable()
        const grown = grownTrack(board, hydrated(table), 'railroad.blue', 30)
        const building = act(
            edited(table, (state) => {
                state.track = grown
            }),
            { type: ActionType.Build }
        )
        const state = hydrated(building)
        const last = only(legalPlacements(board, state, 5)[0], 'last placement')
        const placed = act(building, {
            type: ActionType.BuildTrack,
            railroadId: last.railroadId,
            hexId: last.hexId
        })
        const reached = board.districtIn(last.hexId)
        const built = `Dana built Blue${reached ? ` · reached ${districtName(reached)}` : ''}`
        const taken = act(placed, { type: ActionType.TakeOverGroup, groupId: 'railroad.green' })
        expect(texts(roundsOf(taken).at(-1))).toEqual([built, 'Blue took over Green'])
        const declined = act(act(placed, { type: ActionType.DeclineTakeover }), {
            type: ActionType.FinishBuild
        })
        const left = 5 - board.cost(last.hexId)
        expect(texts(roundsOf(declined).at(-1))).toEqual([
            `${built} · ${left} ${left === 1 ? 'point' : 'points'} left`,
            'Blue: no takeover'
        ])
    })

    it('reads a round’s scoring and closing as results: who got what VP, which mines closed and the Replacement Order, never how', () => {
        const table = playRound(setUpTable())
        const scoring = only(table.actions.findLast(isScoreMines)?.metadata, 'scoring')
        const closing = only(table.actions.findLast(isCloseMines)?.metadata, 'closing')
        const totals = new Map<string, number>()
        for (const score of scoring.scores) {
            totals.set(score.playerId, (totals.get(score.playerId) ?? 0) + score.vp)
        }
        const scored = [...totals].filter(([, vp]) => vp > 0)
        const round = only(roundsOf(table).at(-1), 'round 1')
        const results = round.lines.filter((line) => line.result).map((line) => line.text)
        expect(results).toEqual([
            scored.length === 0
                ? 'Mines scored: none'
                : `Mines scored: ${scored.map(([playerId, vp]) => `${nameOf(playerId)} +${vp}`).join(', ')}`,
            closing.closed.length === 0
                ? 'Closed: none'
                : `Closed: ${closing.closed
                      .map(
                          (mine) =>
                              `${districtName(mine.districtId)} (${claimName(mine.districtId, mine.claimNumber)}, ${nameOf(mine.playerId)})`
                      )
                      .join(', ')}`,
            `Replacement order: ${closing.replacementOrder.map((box) => nameOf(box.playerId)).join(', ')}`
        ])
        expect(results.join(' ')).not.toMatch(/[=×÷]|\bper\b|\beach\b/)
        expect(round.summary).toBe(results[0])
    })

    it('puts the refills under the round they close, and the Locomotive’s new holder at the head of the next round', () => {
        const table = refillAll(playRound(setUpTable()))
        const endRound = only(table.actions.findLast(isEndRound)?.metadata, 'end of round')
        const rounds = roundsOf(table)
        expect(rounds.map((round) => round.title)).toEqual(['Setup', 'Round 1', 'Round 2'])
        const refills: GameAction[] = table.actions.filter(
            (action) =>
                action.type === ActionType.PlaceClaim &&
                table.actions.indexOf(action) >
                    table.actions.findIndex((other) => isCloseMines(other))
        )
        const roundOne = only(rounds[1], 'round 1')
        expect(roundOne.lines.slice(-refills.length).map((line) => line.actionIds)).toEqual(
            refills.map((action) => [action.id])
        )
        expect(texts(rounds[2])).toEqual([`${nameOf(endRound.firstPlayerId)} takes the Locomotive`])
    })
})
