import { describe, expect, it } from 'vitest'
import {
    Prng,
    assert,
    assertExists,
    validateGameResult,
    type Game,
    type GameAction
} from '@tabletop/common'
import { GALVESTON, HexKind, MAP_HEXES } from '../components/map.js'
import { RailroadId, buildableCubes, railroadDefinition } from '../components/railroads.js'
import { RANCH_MARKERS } from '../components/rules.js'
import { isEndGame } from '../actions/endGame.js'
import { isGoWest } from '../actions/goWest.js'
import { isOpenTexasPacific } from '../actions/openTexasPacific.js'
import { EndCondition } from '../model/endCheck.js'
import type { HydratedTexasPacificGameState, TexasPacificGameState } from '../model/gameState.js'
import { sharesSold } from '../model/network.js'
import { driverMove } from '../testing/driver.js'
import { createGame, engine, holdings, masterSeed, openedTable } from '../testing/table.js'
import { ActionType } from './actions.js'
import { TexasPacificApiActions } from './apiActions.js'
import { TexasPacificRuntime } from './runtime.js'
import { MachineState } from './states.js'

const GAMES_PER_PLAYER_COUNT = 200
const SLOW_TEST_TIMEOUT_MS = 180_000
const MOST_ACTIONS_IN_A_GAME = 5000
const MOST_RAILROADS_IN_A_HEX = 5

type Playthrough = {
    game: Game
    initial: TexasPacificGameState
    history: GameAction[]
    final: TexasPacificGameState
}

function seedFor(seed: number): string {
    return `${masterSeed.slice(0, -4)}${seed.toString(16).padStart(4, '0')}`
}

// Cash and treasuries never negative, at most five railroads in a hex, the 22 Ranch markers
// all on the map or held, no railroad selling more certificates or building more track than it
// has.
function checkInvariants(state: TexasPacificGameState) {
    for (const player of state.players) {
        assert(player.cash >= 0, `${player.playerId} has negative cash`)
    }
    const held = state.players.reduce((sum, player) => sum + player.ranches, 0)
    assert(state.ranchesOnMap.length + held === RANCH_MARKERS, 'A Ranch marker went missing')
    const railroadsInHex = new Map<string, number>()
    for (const railroad of state.railroads) {
        assert(railroad.treasury >= 0, `${railroad.id} has a negative treasury`)
        assert(
            sharesSold(railroad) <= railroadDefinition(railroad.id).shares,
            `${railroad.id} sold more certificates than it has`
        )
        assert(
            Math.max(railroad.track.length - 1, 0) <= buildableCubes(railroad.id),
            `${railroad.id} built more track than it has`
        )
        assert(new Set(railroad.track).size === railroad.track.length, 'A hex holds two cubes')
        for (const hexId of railroad.track) {
            railroadsInHex.set(hexId, (railroadsInHex.get(hexId) ?? 0) + 1)
        }
    }
    for (const [hexId, count] of railroadsInHex) {
        assert(count <= MOST_RAILROADS_IN_A_HEX, `${hexId} holds ${count} railroads`)
    }
}

function playToEnd(count: number, seed: number): Playthrough {
    const game = createGame(count)
    const initial = engine.startGame(game, { masterSeed: seedFor(seed) }).initialState
    const random = new Prng({ seed, invocations: 0 })
    const history: GameAction[] = []
    let state = initial
    checkInvariants(state)
    while (state.result === undefined) {
        assert(history.length < MOST_ACTIONS_IN_A_GAME, 'The game did not finish')
        const [playerId] = state.activePlayerIds
        assertExists(playerId, `Nobody can act in ${state.machineState}`)
        const action = driverMove(
            TexasPacificRuntime.hydrator.hydrateState(state),
            playerId,
            random
        )
        const result = engine.executeCanonicalAction({ game, state, action })
        history.push(...result.processedActions)
        state = result.updatedState
        checkInvariants(state)
    }
    return { game, initial, history, final: state }
}

function replay({ game, initial, history }: Playthrough): TexasPacificGameState {
    return history.reduce(
        (state, action) => engine.applyProcessedAction({ game, state, action }),
        initial
    )
}

describe.each([2, 3, 4, 5, 6])('Texas & Pacific with %i players (End of game)', (count) => {
    it(
        `plays ${GAMES_PER_PLAYER_COUNT} seeded test-driver games to an end without a stuck state, the invariants holding after every action, each replaying to the same state`,
        () => {
            const ended = new Map<EndCondition, number>()
            let openings = 0
            let wentWest = 0
            for (let seed = 1; seed <= GAMES_PER_PLAYER_COUNT; seed++) {
                const playthrough = playToEnd(count, seed)
                const { final, history } = playthrough
                expect(final.machineState).toBe(MachineState.EndOfGame)
                expect(() => validateGameResult(final)).not.toThrow()
                const ending = history.filter(isEndGame).at(-1)?.metadata
                assertExists(ending, 'The game ends with EndGame')
                expect(ending.endConditions.length).toBeGreaterThan(0)
                expect(replay(playthrough)).toEqual(final)
                for (const condition of ending.endConditions) {
                    ended.set(condition, (ended.get(condition) ?? 0) + 1)
                }
                openings += history.some(isOpenTexasPacific) ? 1 : 0
                wentWest += history.filter(isGoWest).length
            }
            expect(openings).toBeGreaterThan(0)
            expect(wentWest).toBeGreaterThan(0)
            console.log(
                `${count} players: ${GAMES_PER_PLAYER_COUNT} games; ends ${JSON.stringify(Object.fromEntries(ended))}; T&P opened in ${openings}; ${wentWest} Go West`
            )
        },
        SLOW_TEST_TIMEOUT_MS
    )

    it('plays the same game again from the same seed', () => {
        const first = playToEnd(count, 7)
        const second = playToEnd(count, 7)
        const moves = (history: GameAction[]) =>
            history.map((action) => ({ ...action, createdAt: undefined, updatedAt: undefined }))
        expect(moves(second.history)).toEqual(moves(first.history))
        expect({ ...second.final, id: first.final.id }).toEqual(first.final)
    })
})

describe('the invariant check the test-driver games run', () => {
    const PLAIN_HEXES = MAP_HEXES.filter((hex) => hex.kind === HexKind.Plain).map((hex) => hex.id)
    const ghh = (state: HydratedTexasPacificGameState) => state.railroad(RailroadId.GHH)
    const broken: [string, (state: HydratedTexasPacificGameState) => void][] = [
        [
            'negative cash',
            (state) => {
                const [first] = state.players
                assertExists(first, 'The table has a first seat')
                first.cash = -1
            }
        ],
        ['a negative treasury', (state) => (ghh(state).treasury = -1)],
        ['a lost Ranch marker', (state) => (state.ranchesOnMap = state.ranchesOnMap.slice(1))],
        ['a certificate too many', (state) => (ghh(state).shares = holdings(...state.seatOrder))],
        [
            'more track than the railroad has',
            (state) =>
                ghh(state).track.push(...PLAIN_HEXES.slice(0, buildableCubes(RailroadId.GHH) + 1))
        ],
        ['two cubes of one railroad in a hex', (state) => ghh(state).track.push(GALVESTON)]
    ]

    it('passes a sound state', () => {
        expect(() => checkInvariants(openedTable().state)).not.toThrow()
    })

    it.each(broken)('catches %s', (_name, breakIt) => {
        const table = openedTable()
        const state = table.hydrated
        breakIt(state)
        expect(() => checkInvariants(state)).toThrow()
    })
})

describe('the serialized actions (Turn)', () => {
    it(
        'are each used by test-driver games and registered with the hydrator, the players’ own with the API',
        () => {
            const typesUsed = new Set<string>()
            for (let seed = 1; seed <= 20; seed++) {
                for (const action of playToEnd(4, seed).history) {
                    typesUsed.add(action.type)
                    expect(TexasPacificRuntime.hydrator.hydrateAction(action).type).toBe(
                        action.type
                    )
                }
            }
            const every = Object.values(ActionType).toSorted()
            expect([...typesUsed].toSorted()).toEqual(every)
            const system = [
                ActionType.AwardShare,
                ActionType.CompleteTrack,
                ActionType.OpenTexasPacific,
                ActionType.PayGeneralDividends,
                ActionType.EndGame
            ]
            expect(Object.keys(TexasPacificApiActions).toSorted()).toEqual(
                every.filter((type) => !system.includes(type))
            )
        },
        SLOW_TEST_TIMEOUT_MS
    )
})
