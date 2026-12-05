import { reportGameProgress } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { BoardMap } from '../data/boardMap.js'
import { boardMap } from '../data/boardMaps.js'
import { GERMANY_FIXTURE_MAP, MAIN_HEX } from '../testing/fixtureMap.js'
import { buildState, spectatorView } from '../testing/fixtures.js'
import { SncfRuntime } from './runtime.js'
import { MachineState } from './states.js'

vi.mock('../data/boardMaps.js', async () => {
    const fixture = await import('../testing/fixtureBoardMaps.js')
    return { ...fixture, boardMap: vi.fn(fixture.boardMap) }
})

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

    it('does not mark four empty boxes as final: a sale can refill one', () => {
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
        ).toEqual({ fraction: 0.8, label: '4 of 5 boxes empty, top railroad 1 point' })
    })

    it('reports the end once the game is over', () => {
        expect(progressOf({ machineState: MachineState.EndOfGame })).toEqual({
            fraction: 1,
            label: 'Game over',
            final: true
        })
    })

    it('measures progress on Germany by the purple cities holding a cube, not by the boxes (End of the Game, Germany)', () => {
        expect(
            progressOf({
                mapId: 'map.de',
                track: { [MAIN_HEX]: ['railroad.red'] },
                boxes: { 'railroad.blue': 0, 'railroad.green': 0 },
                points: { 'railroad.red': 8 }
            })
        ).toEqual({
            fraction: expect.closeTo(1 / 3, 3),
            label: '1 of 3 purple cities filled, top railroad 8 points'
        })
    })

    it('reports no progress, not an invalid fraction, on a Germany board with no purple city', () => {
        const state = spectatorView(buildState({ mapId: 'map.de', points: { 'railroad.red': 3 } }))
        vi.mocked(boardMap).mockReturnValueOnce(
            new BoardMap({ ...GERMANY_FIXTURE_MAP, hexes: [], cities: [], impassable: [] })
        )
        expect(reportGameProgress(SncfRuntime, state)).toEqual({
            fraction: 0,
            label: 'Top railroad 3 points'
        })
    })
})
