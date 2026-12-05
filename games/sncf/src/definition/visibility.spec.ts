import { describe, expect, it, vi } from 'vitest'
import { HydratedSncfGameState, SncfGameStateValidator } from '../model/gameState.js'
import type { Shares } from '../model/playerState.js'
import {
    buildState,
    seatView,
    spectatorView,
    startedTable,
    type StateRecipe
} from '../testing/fixtures.js'
import { MachineState } from './states.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

const HOLDINGS: Record<string, Shares> = {
    dana: { 'railroad.red': 3, 'railroad.blue': 1 },
    rhys: { 'railroad.green': 2 },
    ann: { 'railroad.yellow': 4 },
    tovah: { 'railroad.black': 1, 'railroad.purple': 1 }
}
const MID_GAME: StateRecipe = {
    shares: HOLDINGS,
    track: { 'hex.fr.2-2': ['railroad.red'], 'hex.fr.2-0': ['railroad.red'] },
    points: { 'railroad.red': 1 }
}

describe('hidden holdings (Setup, Sell and Buy Stock; rules-interpretations: What is hidden)', () => {
    it('shows a seat its own shares and no other seat’s', () => {
        const state = buildState(MID_GAME)
        const view = seatView(state, 'rhys')
        for (const player of view.players) {
            if (player.playerId === 'rhys') {
                expect(player.shares).toEqual(HOLDINGS.rhys)
            } else {
                expect(Object.hasOwn(player, 'shares')).toBe(false)
            }
        }
    })

    it('shows a spectator no seat’s shares', () => {
        const view = spectatorView(buildState(MID_GAME))
        expect(view.players.some((player) => Object.hasOwn(player, 'shares'))).toBe(false)
    })

    it('shows everyone every share count, box, track and point total', () => {
        const state = buildState(MID_GAME)
        for (const view of [spectatorView(state), seatView(state, 'ann')]) {
            expect(view.players.map((player) => player.shareCount)).toEqual([4, 2, 4, 2])
            expect(view.boxes).toEqual(state.boxes)
            expect(view.track).toEqual(state.track)
            expect(view.points).toEqual(state.points)
        }
    })

    it('shows every seat’s shares once the game is over (End of the Game)', () => {
        const state = buildState({ ...MID_GAME, machineState: MachineState.EndOfGame })
        for (const view of [spectatorView(state), seatView(state, 'tovah')]) {
            expect(
                Object.fromEntries(view.players.map((player) => [player.playerId, player.shares]))
            ).toEqual(HOLDINGS)
            expect(SncfGameStateValidator.Check(view)).toBe(true)
        }
    })

    it('keeps the opening draw’s random stream and the reproduction seed out of every view', () => {
        const { state } = startedTable(4)
        for (const view of [spectatorView(state), seatView(state, 'dana')]) {
            expect(view.protectedPrng).toEqual({ seed: 0, invocations: 0 })
            expect(view).not.toHaveProperty('masterSeed')
        }
    })

    it('hydrates a seat’s view as well as the canonical state', () => {
        const state = buildState(MID_GAME)
        const view = seatView(state, 'dana')
        const hydrated = new HydratedSncfGameState(view)
        expect(hydrated.dehydrate()).toEqual(view)
        expect(hydrated.getPlayerState('dana').sharesOf('railroad.red')).toBe(3)
        expect(() => hydrated.getPlayerState('rhys').sharesOf('railroad.green')).toThrow(/hidden/)
        const canonical = new HydratedSncfGameState(state.dehydrate())
        expect(canonical.getPlayerState('rhys').sharesOf('railroad.green')).toBe(2)
        expect(SncfGameStateValidator.Check(view)).toBe(false)
    })

    it('marks every new game as one that hides information', () => {
        expect(startedTable(4).game.protectedInformation).toBe(true)
    })
})
