import { describe, expect, it, vi } from 'vitest'
import { MachineState } from '../definition/states.js'
import { buildState, canonicalOf, freshState, type StateRecipe } from '../testing/fixtures.js'
import { cubeAccountingErrors } from '../testing/invariants.js'
import {
    CURRENT_SNCF_REVISION,
    HydratedSncfGameState,
    SncfGameStateValidator,
    type SncfGameState,
    type SncfProjectedState
} from './gameState.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

const MID_BUILD: StateRecipe = {
    playerCount: 4,
    machineState: MachineState.Building,
    currentPlayerId: 'rhys',
    shares: {
        dana: { 'railroad.red': 5, 'railroad.blue': 3 },
        rhys: { 'railroad.green': 4, 'railroad.yellow': 4 },
        ann: { 'railroad.purple': 6, 'railroad.black': 2 },
        tovah: { 'railroad.red': 1, 'railroad.blue': 2, 'railroad.black': 5 }
    },
    track: {
        'hex.fr.2-2': ['railroad.red', 'railroad.blue'],
        'hex.fr.2-0': ['railroad.red'],
        'hex.fr.3-3': ['railroad.green'],
        'hex.fr.4-4': ['railroad.green']
    },
    points: { 'railroad.red': 1, 'railroad.green': 1 },
    building: { railroadId: 'railroad.green', placed: 1 }
}

function roundTrip(state: HydratedSncfGameState): SncfProjectedState {
    return new HydratedSncfGameState(structuredClone(state.dehydrate())).dehydrate()
}

function isValid(state: SncfProjectedState): boolean {
    return SncfGameStateValidator.Check(state)
}

function changed(change: (state: SncfGameState) => void): SncfGameState {
    const state = structuredClone(canonicalOf(buildState(MID_BUILD)))
    change(state)
    return state
}

describe('SncfGameState (Components, rules-interpretations: Public counts are stored)', () => {
    it('round-trips a fresh and a mid-build state unchanged', () => {
        for (const state of [freshState(), buildState(MID_BUILD)]) {
            expect(isValid(state.dehydrate())).toBe(true)
            expect(roundTrip(state)).toEqual(state.dehydrate())
        }
    })

    it('opens on France with the six suburbs started, the opening draw dealt and no points', () => {
        const state = freshState(4)
        expect(state.mapId).toBe('map.fr')
        expect(Object.keys(state.track)).toHaveLength(6)
        expect(Object.values(state.boxes).reduce((sum, box) => sum + box, 0)).toBe(6 * 31 - 4 * 8)
        expect(Object.values(state.points)).toEqual([0, 0, 0, 0, 0, 0])
        expect(state.players.map((player) => player.shareCount)).toEqual([8, 8, 8, 8])
        expect(state.building).toBeUndefined()
        expect(state.trade).toBeUndefined()
        expect(state.sncfRevision).toBe(CURRENT_SNCF_REVISION)
    })

    it('plays the map the game was created on', () => {
        expect(freshState(3, 'map.de').mapId).toBe('map.de')
    })

    it('keeps track only in hexes of the state’s map (Build Railroad Track)', () => {
        expect(isValid(changed((state) => (state.track['hex.de.1-1'] = ['railroad.red'])))).toBe(
            false
        )
        expect(isValid(changed((state) => (state.track['hex.fr.1-1'] = ['railroad.red'])))).toBe(
            true
        )
    })

    it('never lists a railroad twice in a hex (Build Railroad Track)', () => {
        expect(
            isValid(
                changed((state) => (state.track['hex.fr.0-0'] = ['railroad.red', 'railroad.red']))
            )
        ).toBe(false)
    })

    it('holds at most two railroads in a hex, and no empty hex entry', () => {
        expect(
            isValid(
                changed(
                    (state) =>
                        (state.track['hex.fr.0-0'] = [
                            'railroad.red',
                            'railroad.blue',
                            'railroad.green'
                        ])
                )
            )
        ).toBe(false)
        expect(isValid(changed((state) => (state.track['hex.fr.0-0'] = [])))).toBe(false)
    })

    it('keeps every box count within 0 to 32 (rules-interpretations: Cubes)', () => {
        expect(isValid(changed((state) => (state.boxes['railroad.red'] = 0)))).toBe(true)
        expect(isValid(changed((state) => (state.boxes['railroad.red'] = 32)))).toBe(true)
        expect(isValid(changed((state) => (state.boxes['railroad.red'] = 33)))).toBe(false)
        expect(isValid(changed((state) => (state.boxes['railroad.red'] = -1)))).toBe(false)
        expect(isValid(changed((state) => (state.boxes['railroad.red'] = 1.5)))).toBe(false)
    })

    it('stores a box and points for every railroad', () => {
        expect(
            isValid(changed((state) => Reflect.deleteProperty(state.boxes, 'railroad.black')))
        ).toBe(false)
        expect(
            isValid(changed((state) => Reflect.deleteProperty(state.points, 'railroad.black')))
        ).toBe(false)
        expect(isValid(changed((state) => (state.points['railroad.black'] = -1)))).toBe(false)
    })

    it('keeps a railroad’s points past the end of the printed points track (rules-interpretations: City points)', () => {
        expect(isValid(changed((state) => (state.points['railroad.black'] = 45)))).toBe(true)
    })

    it('stores only the shares a seat holds, by railroad', () => {
        expect(isValid(changed((state) => (state.players[0].shares['railroad.green'] = 0)))).toBe(
            false
        )
        expect(
            isValid(changed((state) => Reflect.set(state.players[0].shares, 'railroad.orange', 1)))
        ).toBe(false)
        expect(isValid(changed((state) => (state.players[0].shareCount = -1)))).toBe(false)
    })

    it('holds a build of one railroad with at most 5 track placed (Build Railroad Track)', () => {
        expect(
            isValid(
                changed((state) => (state.building = { railroadId: 'railroad.red', placed: 5 }))
            )
        ).toBe(true)
        expect(
            isValid(
                changed((state) => (state.building = { railroadId: 'railroad.red', placed: 6 }))
            )
        ).toBe(false)
    })

    it('holds the colour sold this turn (Sell and Buy Stock)', () => {
        const state = buildState({
            ...MID_BUILD,
            machineState: MachineState.Buying,
            building: undefined,
            trade: { soldRailroadId: 'railroad.red' }
        })
        expect(isValid(state.dehydrate())).toBe(true)
        expect(state.trade).toEqual({ soldRailroadId: 'railroad.red' })
    })

    it('refuses a state from a revision this code does not know', () => {
        expect(isValid(changed((state) => (state.sncfRevision = CURRENT_SNCF_REVISION + 1)))).toBe(
            false
        )
    })
})

describe('cube accounting (spec helper)', () => {
    it('accounts for every cube of a fresh and a mid-build state', () => {
        expect(cubeAccountingErrors(freshState().dehydrate())).toEqual([])
        expect(cubeAccountingErrors(buildState(MID_BUILD).dehydrate())).toEqual([])
    })

    it('reports a colour whose cubes do not add up to 33', () => {
        const state = changed((draft) => (draft.boxes['railroad.green'] = 20))
        expect(cubeAccountingErrors(state)).toEqual([
            'railroad.green: marker 1 + box 20 + track 2 + shares 4 = 27, not 33'
        ])
    })

    it('reports a seat whose share count is not its holdings', () => {
        const state = changed((draft) => (draft.players[1].shareCount = 9))
        expect(cubeAccountingErrors(state)).toEqual(['rhys: share count 9, holding 8'])
    })
})
