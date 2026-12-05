import {
    GameResult,
    assertExists,
    validateGameResult,
    type CanonicalActionTransition
} from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { isBuildTrack } from '../actions/buildTrack.js'
import { isEndGame } from '../actions/endGame.js'
import { isEndTurn } from '../actions/endTurn.js'
import { BALKAN_MAP } from '../data/balkanMap.js'
import { BUSINESS_INTERESTS } from '../data/cards.js'
import { RULE_TABLES } from '../data/ruleTables.js'
import {
    BalkanRailwaysGameStateValidator,
    HydratedBalkanRailwaysGameState,
    type BalkanRailwaysGameState
} from '../model/gameState.js'
import { cubesIn, hasCubeIn, hasRoomIn } from '../rules/railways.js'
import { createGame, engine, masterSeed, seatIds } from '../testing/fixtures.js'
import { RandomTable } from '../testing/randomTable.js'
import { ActionType } from './actions.js'
import { BalkanRailwaysRuntime } from './runtime.js'
import { MachineState } from './states.js'

// A whole game takes a few seconds; the margin covers a loaded machine.
const WHOLE_GAME_TIMEOUT_MS = 60_000
const USER_ACTION_LIMIT = 2_000

// Seeds whose games, together, reach an Orient Express claim, a removal, an emptied supply and
// the end with fewer than two players left. They move if the random table changes how it plays.
const SEEDS: Readonly<Record<number, readonly number[]>> = {
    3: [3, 5, 7],
    4: [1, 3, 9],
    5: [2, 10, 14]
}

// Each seeded game's winners and final victory points, so a change in how a game plays or scores
// shows up here. They move with the seeds.
const RESULTS: Readonly<
    Record<string, { winners: readonly string[]; points: Readonly<Record<string, number>> }>
> = {
    '3/3': { winners: ['dana'], points: { dana: 6, rhys: 3, ann: 0 } },
    '3/5': { winners: ['rhys'], points: { rhys: 7, ann: 0, dana: 0 } },
    '3/7': { winners: ['rhys'], points: { rhys: 3, ann: 2, dana: 0 } },
    '4/1': { winners: ['tovah'], points: { tovah: 4, ann: 2, dana: 1, rhys: 0 } },
    '4/3': { winners: ['tovah'], points: { tovah: 3, rhys: 2, dana: 1, ann: 0 } },
    '4/9': { winners: ['tovah'], points: { tovah: 3, rhys: 2, ann: 2, dana: 1 } },
    '5/2': { winners: ['ann'], points: { ann: 4, tovah: 1, dana: 1, imre: 0, rhys: 0 } },
    '5/10': { winners: ['ann'], points: { ann: 4, rhys: 3, dana: 1, imre: 0, tovah: 0 } },
    '5/14': { winners: ['imre'], points: { imre: 8, rhys: 1, tovah: 1, ann: 0, dana: 0 } }
}

const played = new Map<string, RandomTable>()

// Each seeded game is played once and shared by the specs that read it.
function playedGame(count: number, seed: number): RandomTable {
    const key = `${count}/${seed}`
    const known = played.get(key)
    if (known) {
        return known
    }
    const table = new RandomTable(seatIds(count), seed)
    table.playToEnd(USER_ACTION_LIMIT, (transition) => checkInvariants(transition))
    played.set(key, table)
    return table
}

// What must hold after every action, user or system (rules-interpretations.md, Cubes, Track,
// Building, Money, Removal).
function checkInvariants({ action, after }: CanonicalActionTransition<BalkanRailwaysGameState>) {
    expect(BalkanRailwaysGameStateValidator.Check(after)).toBe(true)
    const state = new HydratedBalkanRailwaysGameState(structuredClone(after))
    const where = `after ${action.type} at action ${after.actionCount}`

    for (const player of state.players) {
        const placed = state.track.filter((cube) => cube.playerId === player.playerId).length
        const supply = state.supplyOf(player.playerId)
        expect(player.cash, where).toBeGreaterThanOrEqual(0)
        expect(player.loans, where).toBeGreaterThanOrEqual(0)
        expect(player.loans, where).toBeLessThanOrEqual(RULE_TABLES.maxLoans)
        expect(supply, where).toBeGreaterThanOrEqual(0)
        expect(placed + player.incomeMarkers + RULE_TABLES.loanTrackCubes + supply, where).toBe(
            RULE_TABLES.cubesPerPlayer
        )
        // One income marker from setup and one more for each threshold income has passed.
        const passed = RULE_TABLES.incomeMarkerThresholds.filter(
            (threshold) => player.income > threshold
        ).length
        expect(player.incomeMarkers, where).toBe(RULE_TABLES.startingIncomeMarkers + passed)
        const approaches = state.track.filter(
            (cube) =>
                cube.playerId === player.playerId &&
                BALKAN_MAP.kind(cube.hexId) === 'istanbul-approach'
        )
        expect(approaches.length, where).toBeLessThanOrEqual(1)
    }

    for (const hex of BALKAN_MAP.hexes) {
        const cubes = cubesIn(state.track, hex.id)
        const { capacity } = BALKAN_MAP.rule(hex.id)
        if (capacity !== 'unlimited') {
            expect(cubes.length, `${hex.id} ${where}`).toBeLessThanOrEqual(capacity)
        }
        expect(new Set(cubes.map((cube) => cube.playerId)).size, `${hex.id} ${where}`).toBe(
            cubes.length
        )
    }

    expect(state.buildLimit, where).toBeGreaterThanOrEqual(RULE_TABLES.buildLimit.start)
    expect(state.buildLimit, where).toBeLessThanOrEqual(RULE_TABLES.buildLimit.maximum)
    if (isBuildTrack(action)) {
        expect(action.hexes.length, where).toBeLessThanOrEqual(state.buildLimit)
    }

    // A face-up card's holder has no cube in its hex, and the hex still has room for one.
    for (const card of BUSINESS_INTERESTS) {
        const holding = state.cards[card.id]
        if (holding?.faceUp) {
            expect(hasCubeIn(state.track, card.hexId, holding.playerId), where).toBe(false)
            expect(hasRoomIn(BALKAN_MAP, state.track, card.hexId), where).toBe(true)
        }
    }

    for (const playerId of state.activePlayerIds) {
        expect(state.out, where).not.toContain(playerId)
    }
}

function endTurnsOf(table: RandomTable) {
    return table.processed.filter(isEndTurn)
}

function emptiedSupply(state: BalkanRailwaysGameState): boolean {
    const hydrated = new HydratedBalkanRailwaysGameState(structuredClone(state))
    return hydrated.players.some((player) => hydrated.supplyOf(player.playerId) === 0)
}

const GAMES = Object.entries(SEEDS).flatMap(([count, seeds]) =>
    seeds.map((seed) => ({ count: Number(count), seed }))
)

describe.each(GAMES)(
    'a game of $count players played by random legal moves from seed $seed (rules-interpretations.md, End of the game, Awards)',
    ({ count, seed }) => {
        it(
            'keeps every invariant after every action and ends at the end of a turn',
            () => {
                const table = playedGame(count, seed)
                const finished = table.state
                expect(finished.machineState).toBe(MachineState.Ended)
                expect(finished.activePlayerIds).toEqual([])

                const lastEndTurn = endTurnsOf(table).at(-1)
                assertExists(lastEndTurn, 'The game ended at the end of a turn')
                expect(lastEndTurn.metadata?.gameEnds).toBe(true)
                expect(endTurnsOf(table).filter((each) => each.metadata?.gameEnds)).toHaveLength(1)
                const remaining = finished.players.filter(
                    (player) => !finished.out.includes(player.playerId)
                )
                expect(emptiedSupply(finished) || remaining.length < 2).toBe(true)
                expect(table.processed.at(-1)?.type).toBe(ActionType.EndGame)
            },
            WHOLE_GAME_TIMEOUT_MS
        )

        it(
            'ends with the winners and final victory points pinned for its seed',
            () => {
                const endGame = playedGame(count, seed).processed.find(isEndGame)
                assertExists(endGame?.metadata, 'EndGame records the scoring')
                const { ranking, winningPlayerIds } = endGame.metadata
                expect({
                    winners: winningPlayerIds,
                    points: Object.fromEntries(
                        ranking.map((place) => [place.playerId, place.victoryPoints])
                    )
                }).toEqual(RESULTS[`${count}/${seed}`])
            },
            WHOLE_GAME_TIMEOUT_MS
        )

        it(
            'scores the awards into a result the platform accepts',
            () => {
                const finished = playedGame(count, seed).state
                expect(() => validateGameResult(finished)).not.toThrow()
                const endGame = playedGame(count, seed).processed.find(isEndGame)
                assertExists(endGame?.metadata, 'EndGame records the scoring')
                const { ranking, winningPlayerIds } = endGame.metadata

                const finalScores = BalkanRailwaysRuntime.scoring.finalScores(finished)
                expect(Object.keys(finalScores).toSorted()).toEqual(seatIds(count).toSorted())
                expect(
                    Object.fromEntries(
                        ranking.map((place) => [place.playerId, place.victoryPoints])
                    )
                ).toEqual(finalScores)
                for (const playerId of finished.out) {
                    expect(finalScores[playerId]).toBe(0)
                }
                expect(finished.winningPlayerIds).toEqual(winningPlayerIds)
                expect(finished.result).toBe(
                    winningPlayerIds.length > 1 ? GameResult.Draw : GameResult.Win
                )
                expect(BalkanRailwaysRuntime.progression.progress(finished)).toMatchObject({
                    fraction: 1,
                    final: true
                })
            },
            WHOLE_GAME_TIMEOUT_MS
        )

        it(
            'rebuilds every processed action, user and system, through the hydrator',
            () => {
                for (const action of playedGame(count, seed).processed) {
                    expect(
                        BalkanRailwaysRuntime.hydrator.hydrateAction(action).dehydrate()
                    ).toEqual(action)
                }
            },
            WHOLE_GAME_TIMEOUT_MS
        )
    }
)

describe('the seeded games together (rules-interpretations.md, Orient Express, Removal, End of the game)', () => {
    const tables = () => GAMES.map(({ count, seed }) => playedGame(count, seed))

    it(
        'claim the Orient Express, remove a player, reach both ends of the game and use every action',
        () => {
            const finished = tables().map((table) => table.state)
            expect(finished.some((state) => state.orientExpress !== undefined)).toBe(true)
            expect(finished.some((state) => state.out.length > 0)).toBe(true)
            expect(finished.some(emptiedSupply)).toBe(true)
            expect(
                finished.some(
                    (state) => !emptiedSupply(state) && state.players.length - state.out.length < 2
                )
            ).toBe(true)
            const types = new Set(tables().flatMap((table) => table.processed.map((a) => a.type)))
            expect([...types].toSorted()).toEqual(Object.values(ActionType).toSorted())
        },
        WHOLE_GAME_TIMEOUT_MS * GAMES.length
    )

    it(
        'play the same game again from the same seed',
        () => {
            const [{ count, seed }] = GAMES
            const again = new RandomTable(seatIds(count), seed)
            again.playToEnd(USER_ACTION_LIMIT)
            // The engine stamps each action with the time it ran, and the state record with an id of its
            // own; everything else repeats.
            const unstamped = (table: RandomTable) =>
                table.processed.map(({ createdAt: _createdAt, ...action }) => action)
            expect(unstamped(again)).toEqual(unstamped(playedGame(count, seed)))
            const { id: _id, ...state } = again.state
            const { id: _firstId, ...first } = playedGame(count, seed).state
            expect(state).toEqual(first)
        },
        WHOLE_GAME_TIMEOUT_MS * 2
    )
})

describe('starting positions (rules-interpretations.md, Start player)', () => {
    it('leaves setup otherwise unchanged when the seat order is assigned', () => {
        const game = createGame(4)
        const uninitialized = engine.generateUninitializedState(game, masterSeed)
        const initialize = (playerIds?: string[]) =>
            BalkanRailwaysRuntime.initializer
                .initializeGameState(
                    game,
                    structuredClone(uninitialized),
                    playerIds ? { playerIds } : undefined
                )
                .dehydrate()
        const drawn = initialize()
        expect(initialize(drawn.turnManager.turnOrder)).toEqual(drawn)
        const byPlayer = (state: BalkanRailwaysGameState) =>
            state.players.toSorted((a, b) => a.playerId.localeCompare(b.playerId))
        const order = [...drawn.turnManager.turnOrder].reverse()
        const assigned = initialize(order)
        expect(assigned.turnManager.turnOrder).toEqual(order)
        expect(assigned.activePlayerIds).toEqual([order[0]])
        // Seat colours, cash and loans belong to the player, not the position.
        expect(byPlayer(assigned)).toEqual(byPlayer(drawn))
        expect({
            ...assigned,
            players: byPlayer(assigned),
            turnManager: drawn.turnManager,
            activePlayerIds: drawn.activePlayerIds
        }).toEqual({ ...drawn, players: byPlayer(drawn) })
    })
})
