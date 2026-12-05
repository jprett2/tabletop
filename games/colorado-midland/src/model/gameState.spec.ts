import { GameState } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { MachineState } from '../definition/states.js'
import { freshState } from '../testing/fixtures.js'
import {
    ColoradoMidlandGameStateValidator,
    CURRENT_COLORADO_MIDLAND_REVISION,
    HydratedColoradoMidlandGameState,
    type ColoradoMidlandGameState
} from './gameState.js'

// A round-two position with every field in use: a large railroad, a declined takeover, a Mine
// Track with scored, unscored and empty positions, a refill under way and a Build half spent.
function midGameState(): HydratedColoradoMidlandGameState {
    const state = freshState(3)
    state.machineState = MachineState.Building
    state.roundManager.startRound(state.actionCount)
    state.getPlayerState('dana').vp = 14
    state.getPlayerState('dana').holdings = { leadville: 1, aspen: 1 }
    state.getPlayerState('rhys').vp = 9
    state.getPlayerState('rhys').holdings = { silverton: 1 }
    state.getPlayerState('ann').vp = 22
    state.track = {
        'hex.4.6': ['railroad.purple', 'railroad.red'],
        'hex.5.6': ['railroad.purple'],
        'hex.3.7': ['railroad.red']
    }
    state.railroads = [
        { id: 'railroad.purple', groups: ['railroad.purple', 'railroad.green'] },
        { id: 'railroad.red', groups: ['railroad.red'] }
    ]
    state.declinedTakeover = ['railroad.red']
    state.mineTrack = [
        { mineId: 'mine-a', districtId: 'creede', claimNumber: 1, playerId: 'ann', scored: true },
        { mineId: 'mine-b', districtId: 'ouray', claimNumber: 2, playerId: 'dana', scored: false },
        null,
        {
            mineId: 'mine-c',
            districtId: 'leadville',
            claimNumber: 1,
            playerId: 'rhys',
            scored: false
        },
        null,
        null,
        null,
        null,
        null
    ]
    state.replacementOrder = [
        { playerId: 'ann', position: 2 },
        { playerId: 'dana', position: 4 }
    ]
    state.setAside = { telluride: 1, leadville: 1, aspen: 1, creede: 1, georgetown: 1 }
    state.discards = { silverton: 1 }
    state.building = { pointsLeft: 3 }
    state.endTriggers = ['could-not-spend']
    return state
}

function roundTrip(state: HydratedColoradoMidlandGameState): ColoradoMidlandGameState {
    return new HydratedColoradoMidlandGameState(structuredClone(state.dehydrate())).dehydrate()
}

describe('state round trip', () => {
    it.each([
        ['a fresh 3-player state', () => freshState(3)],
        ['a fresh 5-player state', () => freshState(5)],
        ['a mid-game state using every field', midGameState]
    ])('initialises, dehydrates and hydrates %s unchanged', (_name, build) => {
        const state = build()
        const dehydrated = state.dehydrate()
        expect(ColoradoMidlandGameStateValidator.Check(dehydrated)).toBe(true)
        expect(roundTrip(state)).toEqual(dehydrated)
        expect(JSON.parse(JSON.stringify(dehydrated))).toEqual(dehydrated)
    })

    it('hydrates the round manager and players with their behaviour', () => {
        const hydrated = new HydratedColoradoMidlandGameState(midGameState().dehydrate())
        expect(hydrated.roundManager.currentRound?.number).toBe(2)
        expect(hydrated.getPlayerState('ann').vp).toBe(22)
        expect(hydrated.turnManager.turnOrder).toEqual(['dana', 'rhys', 'ann'])
    })

    it('refuses a Mine Track with two mines under one id', () => {
        const state = midGameState().dehydrate()
        state.mineTrack[2] = {
            mineId: 'mine-a',
            districtId: 'aspen',
            claimNumber: 1,
            playerId: 'rhys',
            scored: false
        }
        expect(ColoradoMidlandGameStateValidator.Check(state)).toBe(false)
        state.mineTrack[2] = {
            mineId: 'mine-d',
            districtId: 'aspen',
            claimNumber: 1,
            playerId: 'rhys',
            scored: false
        }
        expect(ColoradoMidlandGameStateValidator.Check(state)).toBe(true)
    })
})

describe('state shape', () => {
    it('holds only what play changes: no costs, capacities or victory point values', () => {
        const sharedKeys = new Set(Object.keys(GameState.properties))
        const titleKeys = Object.keys(midGameState().dehydrate()).filter(
            (key) => !sharedKeys.has(key)
        )
        expect(titleKeys.sort()).toEqual([
            'building',
            'coloradoMidlandRevision',
            'declinedTakeover',
            'discards',
            'endTriggers',
            'mineTrack',
            'railroads',
            'replacementOrder',
            'roundManager',
            'setAside',
            'track'
        ])
        expect(Object.keys(freshState().players[0].dehydrate()).sort()).toEqual([
            'color',
            'holdings',
            'playerId',
            'vp'
        ])
    })

    it('refuses a state from a later revision than this code knows', () => {
        const later = {
            ...freshState().dehydrate(),
            coloradoMidlandRevision: CURRENT_COLORADO_MIDLAND_REVISION + 1
        }
        expect(ColoradoMidlandGameStateValidator.Check(later)).toBe(false)
    })

    it('refuses a railroad not named by the first colour group it holds', () => {
        const state = midGameState().dehydrate()
        state.railroads = [{ id: 'railroad.purple', groups: ['railroad.green', 'railroad.purple'] }]
        expect(ColoradoMidlandGameStateValidator.Check(state)).toBe(false)
    })

    it('refuses a railroad holding more than three colour groups', () => {
        const state = midGameState().dehydrate()
        state.railroads = [
            {
                id: 'railroad.purple',
                groups: ['railroad.purple', 'railroad.green', 'railroad.blue', 'railroad.brown']
            }
        ]
        expect(ColoradoMidlandGameStateValidator.Check(state)).toBe(false)
    })

    it('refuses a Mine Track that is not three positions per player', () => {
        const state = midGameState().dehydrate()
        state.mineTrack = state.mineTrack.slice(1)
        expect(ColoradoMidlandGameStateValidator.Check(state)).toBe(false)
    })

    it('refuses a Build with more points left than a Build gives', () => {
        const state = midGameState().dehydrate()
        state.building = { pointsLeft: 6 }
        expect(ColoradoMidlandGameStateValidator.Check(state)).toBe(false)
    })

    it('records during a round only a Build that could not spend its points, no other end condition', () => {
        const state = midGameState().dehydrate()
        expect(ColoradoMidlandGameStateValidator.Check(state)).toBe(true)
        for (const trigger of ['sixty-vp', 'empty-holdings', 'every-district-reached']) {
            const recorded = { ...state, endTriggers: [trigger] }
            expect(ColoradoMidlandGameStateValidator.Check(recorded)).toBe(false)
        }
    })
})
