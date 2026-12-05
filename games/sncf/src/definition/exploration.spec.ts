import { assertExists, getPrng, type GameAction, type Visibility } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import type { RailroadId } from '../data/railroads.js'
import { SncfGameStateValidator, type SncfProjectedState, type Track } from '../model/gameState.js'
import type { Shares } from '../model/playerState.js'
import { cubeAccountingErrors } from '../testing/invariants.js'
import {
    buildState,
    runActions,
    seatView,
    spectatorView,
    startedTable,
    type StateRecipe
} from '../testing/fixtures.js'
import { ActionType } from './actions.js'
import { SncfRuntime } from './runtime.js'
import { MachineState } from './states.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

const { game } = startedTable(4)
const TRACK: Track = { 'hex.fr.2-2': ['railroad.red'], 'hex.fr.2-0': ['railroad.red'] }

function recipe(shares: Record<string, Shares>): StateRecipe {
    return { shares, track: TRACK, points: { 'railroad.red': 1 } }
}

const RHYS_AND_OTHERS = recipe({
    dana: { 'railroad.red': 3, 'railroad.blue': 1 },
    rhys: { 'railroad.green': 2, 'railroad.red': 1 },
    ann: { 'railroad.yellow': 4 },
    tovah: { 'railroad.black': 1, 'railroad.purple': 1 }
})
// The same public counts as above, the hidden seats holding other colours.
const SAME_COUNTS_OTHER_HOLDINGS = recipe({
    dana: { 'railroad.red': 3, 'railroad.yellow': 1 },
    rhys: { 'railroad.green': 2, 'railroad.red': 1 },
    ann: { 'railroad.yellow': 3, 'railroad.black': 1 },
    tovah: { 'railroad.blue': 1, 'railroad.purple': 1 }
})

function populate(view: SncfProjectedState, perspective: Visibility.Perspective, seed = 5) {
    const { exploration } = SncfRuntime
    return exploration.createFromProjectedState({
        game,
        state: view,
        actions: [],
        perspective,
        random: getPrng(seed)
    })
}

describe('exploring from a seat’s view (rules-interpretations: What is hidden)', () => {
    it('deals the other seats holdings that match their share counts and the public cubes', () => {
        const state = buildState(RHYS_AND_OTHERS)
        const rhys = { kind: 'player', playerId: 'rhys' } as const
        const sample = populate(seatView(state, 'rhys'), rhys)
        expect(SncfGameStateValidator.Check(sample)).toBe(true)
        expect(cubeAccountingErrors(sample)).toEqual([])
        expect(sample.players.find((player) => player.playerId === 'rhys')?.shares).toEqual({
            'railroad.green': 2,
            'railroad.red': 1
        })
        expect(sample.boxes).toEqual(state.boxes)
        expect(sample.track).toEqual(state.track)
        expect(sample.points).toEqual(state.points)
    })

    it('samples the same holdings from the same view and seed, whatever the real holdings are', () => {
        const rhys = { kind: 'player', playerId: 'rhys' } as const
        const first = seatView(buildState(RHYS_AND_OTHERS), 'rhys')
        // Each fixture is a new game with its own id; nothing else of the two views differs.
        const second = { ...seatView(buildState(SAME_COUNTS_OTHER_HOLDINGS), 'rhys'), id: first.id }
        expect(second).toEqual(first)
        expect(populate(second, rhys)).toEqual(populate(first, rhys))
    })

    it('deals every seat’s holdings for a spectator', () => {
        const state = buildState(RHYS_AND_OTHERS)
        const sample = populate(spectatorView(state), { kind: 'spectator' })
        expect(SncfGameStateValidator.Check(sample)).toBe(true)
        expect(cubeAccountingErrors(sample)).toEqual([])
    })

    it('keeps the revealed holdings at the end of the game', () => {
        const state = buildState({ ...RHYS_AND_OTHERS, machineState: MachineState.EndOfGame })
        const view = spectatorView(state)
        expect(populate(view, { kind: 'spectator' })).toEqual(view)
    })

    it('explores from the canonical state as it stands', () => {
        const state = buildState(RHYS_AND_OTHERS).dehydrate()
        expect(SncfRuntime.exploration.createFromCanonicalState(state)).toEqual(state)
    })
})

// Rhys's turn; no seat holds red until Rhys buys two of it.
const RED_UNHELD = {
    currentPlayerId: 'rhys',
    shares: {
        dana: { 'railroad.blue': 8 },
        rhys: { 'railroad.blue': 8 },
        ann: { 'railroad.green': 8 },
        tovah: { 'railroad.purple': 8 }
    },
    track: TRACK
}

function trade(playerId: string, sold: RailroadId, bought: RailroadId, count: 1 | 2) {
    return [
        { type: ActionType.SellShare, playerId, railroadId: sold },
        { type: ActionType.BuyShares, playerId, railroadId: bought, count }
    ]
}

// Plays the trades, returning the table after them and the history they made.
function traded(trades: ReturnType<typeof trade>[]) {
    const runs = runActions(buildState(RED_UNHELD), trades.flat())
    const last = runs.at(-1)
    assertExists(last, 'Some trade was played')
    return { state: last.after, actions: runs.flatMap((run) => run.processed) }
}

function populateWithHistory(
    view: SncfProjectedState,
    actions: readonly GameAction[],
    perspective: Visibility.Perspective,
    seed: number
) {
    return SncfRuntime.exploration.createFromProjectedState({
        game,
        state: view,
        actions,
        perspective,
        random: getPrng(seed)
    })
}

function sharesIn(sample: SncfProjectedState, playerId: string): Shares {
    const player = sample.players.find((candidate) => candidate.playerId === playerId)
    assertExists(player?.shares, `${playerId} is dealt a holding`)
    return player.shares
}

describe('exploring with the public history (rules-interpretations: What is hidden)', () => {
    const dana = { kind: 'player', playerId: 'dana' } as const

    it('deals a seat at least the shares of a colour it bought and has not sold since', () => {
        const { state, actions } = traded([trade('rhys', 'railroad.blue', 'railroad.red', 2)])
        for (let seed = 0; seed < 40; seed++) {
            const sample = populateWithHistory(seatView(state, 'dana'), actions, dana, seed)
            expect(sharesIn(sample, 'rhys')['railroad.red']).toBe(2)
            expect(cubeAccountingErrors(sample)).toEqual([])
        }
    })

    it('takes one from that bound for each share of the colour it sold since', () => {
        const { state, actions } = traded([
            trade('rhys', 'railroad.blue', 'railroad.red', 2),
            trade('ann', 'railroad.green', 'railroad.yellow', 2),
            trade('tovah', 'railroad.purple', 'railroad.black', 1),
            trade('dana', 'railroad.blue', 'railroad.green', 1),
            trade('rhys', 'railroad.red', 'railroad.black', 2)
        ])
        for (let seed = 0; seed < 40; seed++) {
            const sample = populateWithHistory(seatView(state, 'dana'), actions, dana, seed)
            const rhys = sharesIn(sample, 'rhys')
            expect(rhys['railroad.red']).toBe(1)
            expect(rhys['railroad.black'] ?? 0).toBeGreaterThanOrEqual(2)
            expect(sharesIn(sample, 'ann')['railroad.yellow'] ?? 0).toBeGreaterThanOrEqual(2)
            expect(sharesIn(sample, 'tovah')['railroad.black'] ?? 0).toBeGreaterThanOrEqual(1)
            expect(cubeAccountingErrors(sample)).toEqual([])
        }
    })

    it('bounds every seat for a spectator, and samples the same from the same history and seed', () => {
        const { state, actions } = traded([trade('rhys', 'railroad.blue', 'railroad.red', 2)])
        const spectator = { kind: 'spectator' } as const
        const sample = populateWithHistory(spectatorView(state), actions, spectator, 3)
        expect(sharesIn(sample, 'rhys')['railroad.red']).toBe(2)
        expect(populateWithHistory(spectatorView(state), actions, spectator, 3)).toEqual(sample)
    })
})
