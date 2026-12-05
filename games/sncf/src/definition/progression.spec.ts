import { reportGameProgress } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { buildState, spectatorView } from '../testing/fixtures.js'
import { SncfRuntime } from './runtime.js'
import { MachineState } from './states.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

function progressOf(recipe: Parameters<typeof buildState>[0]) {
    return reportGameProgress(SncfRuntime, spectatorView(buildState(recipe)))
}

describe('the game’s progress, from public counts (End of the Game, France)', () => {
    it('reports no empty box and the leading railroad’s points at the start', () => {
        expect(progressOf({})).toEqual({
            fraction: 0,
            label: '0 of 5 boxes empty, top railroad 0 points'
        })
    })

    it('measures progress by empty boxes toward the five that end the game', () => {
        expect(
            progressOf({
                boxes: { 'railroad.red': 0, 'railroad.blue': 0 },
                points: { 'railroad.green': 7, 'railroad.black': 12 }
            })
        ).toEqual({ fraction: 0.4, label: '2 of 5 boxes empty, top railroad 12 points' })
    })

    it('marks the turn that a fifth empty box would end as final', () => {
        expect(
            progressOf({
                boxes: {
                    'railroad.red': 0,
                    'railroad.blue': 0,
                    'railroad.green': 0,
                    'railroad.yellow': 0
                },
                points: { 'railroad.black': 1 }
            })
        ).toEqual({ fraction: 0.8, label: '4 of 5 boxes empty, top railroad 1 point', final: true })
    })

    it('reports the end once the game is over', () => {
        expect(progressOf({ machineState: MachineState.EndOfGame })).toEqual({
            fraction: 1,
            label: 'Game over',
            final: true
        })
    })

    it('reports the leading railroad’s points on Germany, whose end the boxes do not decide', () => {
        expect(progressOf({ mapId: 'map.de', points: { 'railroad.red': 8 } })).toEqual({
            fraction: 0,
            label: 'Top railroad 8 points'
        })
    })
})
