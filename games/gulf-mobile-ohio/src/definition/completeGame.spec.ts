import { GameResult, assertExists, validateGameResult, type GameAction } from '@tabletop/common'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { isAwardShare } from '../actions/awardShare.js'
import { isCancelCharter } from '../actions/cancelCharter.js'
import { isEndGame } from '../actions/endGame.js'
import { isFinishBuild } from '../actions/finishBuild.js'
import { isPass } from '../actions/pass.js'
import { isPayDividends } from '../actions/payDividends.js'
import { isPlaceCube } from '../actions/placeCube.js'
import type { BoardMap } from '../data/boardMap.js'
import { RAILROAD_COLOURS } from '../data/colours.js'
import type { MapId } from '../data/maps.js'
import { PLAYER_COUNTS, type PlayerCount } from '../data/playerCounts.js'
import { playMapsOn } from '../model/boards.js'
import {
    GulfMobileOhioGameStateValidator,
    type GulfMobileOhioGameState
} from '../model/gameState.js'
import { allColoursOnTheMap, allPassed, winningPlayerIds } from '../rules/endOfGame.js'
import { cubesLeft } from '../rules/supply.js'
import { latestTurnNumber } from '../rules/turns.js'
import { cubeVpTotal } from '../rules/victoryPoints.js'
import {
    MAX_STEPS,
    driveGame,
    startDrivenGame,
    submit,
    type DrivenGame,
    type DrivenStep,
    type DriverMode
} from '../testing/driver.js'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import { createGame, engine, fixtureBoardFor, hydrated } from '../testing/fixtures.js'
import { LARGE_FIXTURE_BOARD, largeFixtureBoardFor } from '../testing/largeFixtureMap.js'
import { ActionType } from './actions.js'
import { GulfMobileOhioRuntime } from './runtime.js'
import { MachineState } from './states.js'

// A whole game takes well under a second alone; the margin covers a loaded machine.
const WHOLE_GAME_TIMEOUT = 30_000

// Each seeded game's end, winners and final victory points, in turn order, pinned so a change to a
// rule or to the driver that plays them shows here. The driver plays no better than chance; its
// games pin the rules, not good play.
type Pinned = { cause: string; winners: string[]; vp: number[] }
type Script = { playerCount: PlayerCount; seed: number; pinned: Pinned }

// A set of seeded games: the board the specs play the Southern US on, and how the driver chooses.
type WholeGames = {
    board: BoardMap
    boardFor: (mapId: MapId) => BoardMap
    mode: DriverMode
    scripts: Script[]
}

function scripts(pins: readonly (readonly [PlayerCount, number, Pinned])[]): Script[] {
    return pins.map(([playerCount, seed, pinned]) => ({ playerCount, seed, pinned }))
}

// The small test board, the driver choosing uniformly: its games are short, and each pinned one ends
// with every player passing.
const SMALL_BOARD_GAMES: WholeGames = {
    board: FIXTURE_BOARD,
    boardFor: fixtureBoardFor,
    mode: 'uniform',
    scripts: scripts([
        [3, 1, { cause: 'all-passed', winners: ['dana'], vp: [8, 3, 6] }],
        [3, 2, { cause: 'all-passed', winners: ['dana', 'ann'], vp: [4, 0, 4] }],
        [3, 3, { cause: 'all-passed', winners: ['dana'], vp: [7, 4, 4] }],
        [4, 1, { cause: 'all-passed', winners: ['ann'], vp: [0, 5, 9, 0] }],
        [4, 2, { cause: 'all-passed', winners: ['dana'], vp: [8, 0, 0, 3] }],
        [4, 3, { cause: 'all-passed', winners: ['dana', 'rhys', 'tovah'], vp: [4, 4, 3, 4] }],
        [5, 1, { cause: 'all-passed', winners: ['imre'], vp: [3, 3, 0, 0, 4] }],
        [5, 2, { cause: 'all-passed', winners: ['dana'], vp: [6, 3, 4, 3, 0] }],
        [5, 3, { cause: 'all-passed', winners: ['dana'], vp: [5, 0, 3, 1, 4] }]
    ])
}

// The large test board, the driver eager to build: for each player count, one seed whose game ends
// with every player passing and one whose game ends with all six colours on the map.
const LARGE_BOARD_GAMES: WholeGames = {
    board: LARGE_FIXTURE_BOARD,
    boardFor: largeFixtureBoardFor,
    mode: 'eager',
    scripts: scripts([
        [3, 1, { cause: 'all-passed', winners: ['rhys'], vp: [4, 8, 6] }],
        [3, 3, { cause: 'six-colours', winners: ['dana'], vp: [24, 9, 16] }],
        [4, 1, { cause: 'all-passed', winners: ['rhys'], vp: [4, 9, 5, 4] }],
        [4, 3, { cause: 'six-colours', winners: ['tovah'], vp: [13, 11, 13, 16] }],
        [5, 1, { cause: 'all-passed', winners: ['imre'], vp: [5, 1, 3, 4, 8] }],
        [5, 5, { cause: 'six-colours', winners: ['dana'], vp: [25, 5, 16, 11, 5] }]
    ])
}

// The state's id is instance metadata, generated afresh for each game started: not a rule value.
function ruleValues(state: GulfMobileOhioGameState): GulfMobileOhioGameState {
    return { ...state, id: 'state' }
}

function endGameOf(game: DrivenGame) {
    const endGame = game.history.find(isEndGame)
    assertExists(endGame?.metadata, 'The game has no end')
    return endGame.metadata
}

// What a player's cash and victory points should be from the records alone: the starting cash, less
// each share won and each cube paid from their cash, plus each refund and dividend; and the victory
// points of each cube they placed.
type Ledger = { cash: Map<string, number>; vp: Map<string, number> }

function openLedger(initial: GulfMobileOhioGameState): Ledger {
    return {
        cash: new Map(initial.players.map((player) => [player.playerId, player.cash])),
        vp: new Map(initial.players.map((player) => [player.playerId, 0]))
    }
}

function post(ledger: Ledger, action: GameAction) {
    const add = (book: Map<string, number>, playerId: string, amount: number) =>
        book.set(playerId, (book.get(playerId) ?? 0) + amount)
    if (isAwardShare(action) && action.metadata) {
        add(ledger.cash, action.playerId, -action.metadata.price)
    } else if (isPlaceCube(action) && action.metadata) {
        add(ledger.vp, action.playerId, cubeVpTotal(action.metadata.vp))
        if (action.metadata.paidFrom === 'cash') {
            add(ledger.cash, action.playerId, -action.metadata.cost)
        }
    } else if (isCancelCharter(action) && action.metadata) {
        add(ledger.cash, action.playerId, action.metadata.refund)
    } else if (isPayDividends(action) && action.metadata) {
        for (const [playerId, amount] of Object.entries(action.metadata.payouts)) {
            add(ledger.cash, playerId, amount)
        }
    }
}

// The step's cascade completed a Charter a Railroad action, its build finished.
function completesCharter(step: DrivenStep): boolean {
    return step.transitions.some(
        ({ action }) => isFinishBuild(action) && action.metadata?.kind === 'charter'
    )
}

// The step's cascade ended a turn with a Pass, or with a cancelled charter, which counts as one.
function passes(step: DrivenStep): boolean {
    return step.transitions.some(({ action }) => isPass(action) || isCancelCharter(action))
}

function wholeGameSpecs({ mode, scripts: SCRIPTS, board }: WholeGames) {
    const games = new Map<string, DrivenGame>()

    function played({ playerCount, seed }: Script): DrivenGame {
        const key = `${playerCount}:${seed}`
        const game = games.get(key) ?? driveGame(playerCount, seed, mode)
        games.set(key, game)
        return game
    }

    it.each(SCRIPTS)(
        'ends the $playerCount-player game (seed $seed) at once by a rule, within the bound, the game’s own end last',
        (script) => {
            const game = played(script)
            expect(game.steps.length).toBeLessThan(MAX_STEPS)
            const final = hydrated(game.final)
            expect(final.machineState).toBe(MachineState.Ended)
            expect(final.activePlayerIds).toEqual([])
            validateGameResult(game.final)
            expect(game.history.at(-1)?.type).toBe(ActionType.EndGame)
            expect(game.history.filter(isEndGame)).toHaveLength(1)
            expect(GulfMobileOhioGameStateValidator.Check(game.final)).toBe(true)
        },
        WHOLE_GAME_TIMEOUT
    )

    it.each(SCRIPTS)(
        'keeps cash, supply and treasury at $0 or more, and each player’s cash and victory points equal to their records, after every action of the $playerCount-player game (seed $seed)',
        (script) => {
            const game = played(script)
            const ledger = openLedger(game.initial)
            for (const { action, after } of game.steps.flatMap((step) => step.transitions)) {
                post(ledger, action)
                for (const player of after.players) {
                    expect(player.cash).toBeGreaterThanOrEqual(0)
                    expect(player.cash).toBe(ledger.cash.get(player.playerId))
                    expect(player.vp).toBe(ledger.vp.get(player.playerId))
                }
                for (const colour of RAILROAD_COLOURS) {
                    expect(cubesLeft(after, colour)).toBeGreaterThanOrEqual(0)
                }
                expect(after.building?.treasury ?? 0).toBeGreaterThanOrEqual(0)
            }
        },
        WHOLE_GAME_TIMEOUT
    )

    it.each(SCRIPTS)(
        'puts one railroad at most in a rural hex and no railroad twice in a hex, after every action of the $playerCount-player game (seed $seed)',
        (script) => {
            const game = played(script)
            for (const { after } of game.steps.flatMap((step) => step.transitions)) {
                const occupied = board.hexes.filter((hex) => hex.id in after.track)
                expect(occupied).toHaveLength(Object.keys(after.track).length)
                for (const hex of occupied) {
                    const railroadIds = after.track[hex.id] ?? []
                    expect(new Set(railroadIds).size).toBe(railroadIds.length)
                    if (hex.kind === 'rural') {
                        expect(railroadIds).toHaveLength(1)
                    }
                }
            }
        },
        WHOLE_GAME_TIMEOUT
    )

    it.each(SCRIPTS)(
        'offers some player an action after every step of the $playerCount-player game (seed $seed) until it ends',
        (script) => {
            const game = played(script)
            const engineGame = createGame(script.playerCount, 'south', script.seed)
            for (const state of [game.initial, ...game.steps.map((step) => step.after)]) {
                const offered = state.activePlayerIds.flatMap((playerId) =>
                    engine.getValidActionTypesForPlayer(engineGame, state, playerId)
                )
                if (state.result === undefined) {
                    expect(offered.length).toBeGreaterThan(0)
                } else {
                    expect(offered).toEqual([])
                }
            }
        },
        WHOLE_GAME_TIMEOUT
    )

    it.each(SCRIPTS)(
        'gives the $playerCount-player game (seed $seed) to the most victory points, shared on a tie',
        (script) => {
            const final = played(script).final
            const winners = winningPlayerIds(final.players)
            expect(final.winningPlayerIds).toEqual(winners)
            expect(final.result).toBe(winners.length > 1 ? GameResult.Draw : GameResult.Win)
            expect(GulfMobileOhioRuntime.scoring.finalScores(final)).toEqual(
                Object.fromEntries(final.players.map((player) => [player.playerId, player.vp]))
            )
            expect(endGameOf(played(script))).toMatchObject({
                vp: final.players.map((player) => ({ playerId: player.playerId, vp: player.vp })),
                winningPlayerIds: winners
            })
        },
        WHOLE_GAME_TIMEOUT
    )

    it.each(SCRIPTS)(
        'ends the $playerCount-player game (seed $seed) with its pinned cause, winners and final victory points',
        (script) => {
            const game = played(script)
            expect({
                cause: endGameOf(game).cause,
                winners: game.final.winningPlayerIds,
                vp: game.final.players.map((player) => player.vp)
            }).toEqual(script.pinned)
        },
        WHOLE_GAME_TIMEOUT
    )

    it.each(SCRIPTS)(
        'replays the $playerCount-player game (seed $seed) identically from its submitted actions',
        (script) => {
            const game = played(script)
            const { game: replayGame, initial } = startDrivenGame(script.playerCount, script.seed)
            expect(ruleValues(initial)).toEqual(ruleValues(game.initial))
            const replayed = game.steps.reduce(
                (state, step) => submit(replayGame, state, step.input).after,
                initial
            )
            expect(ruleValues(replayed)).toEqual(ruleValues(game.final))
            const again = driveGame(script.playerCount, script.seed, mode)
            expect(again.steps.map((step) => step.input)).toEqual(
                game.steps.map((step) => step.input)
            )
        },
        WHOLE_GAME_TIMEOUT
    )

    it.each(SCRIPTS)(
        'ends the $playerCount-player game (seed $seed) on the step its recorded cause first holds: a completed charter leaving all six colours on the map, or as many passes in a row as players',
        (script) => {
            const game = played(script)
            const last = game.steps.at(-1)
            assertExists(last, 'The game has no steps')
            if (endGameOf(game).cause === 'six-colours') {
                expect(completesCharter(last)).toBe(true)
                expect(allColoursOnTheMap(game.final)).toBe(true)
            } else {
                expect(passes(last)).toBe(true)
                expect(game.final.consecutivePasses).toBe(script.playerCount)
            }
            for (const step of game.steps.slice(0, -1)) {
                expect(step.after.result).toBeUndefined()
                expect(completesCharter(step) && allColoursOnTheMap(step.after)).toBe(false)
                expect(allPassed(step.after)).toBe(false)
            }
        },
        WHOLE_GAME_TIMEOUT
    )

    it(
        'plays every kind of action across the seeds, over many turns',
        () => {
            const history = SCRIPTS.flatMap((script) => played(script).history)
            const types = new Set(history.map((action) => action.type))
            expect([...types].toSorted()).toEqual(Object.values(ActionType).toSorted())
            const longest = Math.max(
                ...SCRIPTS.map((script) => latestTurnNumber(played(script).final))
            )
            expect(longest).toBeGreaterThan(10)
        },
        WHOLE_GAME_TIMEOUT
    )

    return played
}

// Each set plays the Southern US on its own test board, and puts the specs' board back after.
function onBoard({ boardFor }: WholeGames) {
    beforeAll(() => playMapsOn(boardFor))
    afterAll(() => playMapsOn(fixtureBoardFor))
}

describe('whole seeded games on the test board, the driver choosing uniformly (a test-only driver plays every seat)', () => {
    onBoard(SMALL_BOARD_GAMES)
    wholeGameSpecs(SMALL_BOARD_GAMES)
})

describe('whole seeded games on the large test board, the driver eager to build (a test-only driver plays every seat)', () => {
    onBoard(LARGE_BOARD_GAMES)
    const played = wholeGameSpecs(LARGE_BOARD_GAMES)

    it.each(PLAYER_COUNTS)(
        'ends %i-player games both ways: all six colours on the map, and every player passing',
        (playerCount) => {
            const causes = LARGE_BOARD_GAMES.scripts
                .filter((script) => script.playerCount === playerCount)
                .map((script) => endGameOf(played(script)).cause)
            expect(causes.toSorted()).toEqual(['all-passed', 'six-colours'])
        },
        WHOLE_GAME_TIMEOUT
    )
})
