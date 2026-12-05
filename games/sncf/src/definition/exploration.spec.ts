import { getPrng, type Visibility } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { SncfGameStateValidator, type SncfProjectedState, type Track } from '../model/gameState.js'
import type { Shares } from '../model/playerState.js'
import { cubeAccountingErrors } from '../testing/invariants.js'
import {
    buildState,
    seatView,
    spectatorView,
    startedTable,
    type StateRecipe
} from '../testing/fixtures.js'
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
