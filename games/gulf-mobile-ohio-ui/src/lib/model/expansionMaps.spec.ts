import { afterEach, describe, expect, it } from 'vitest'
import { MAP_IDS, boardMap, type MapId } from '@tabletop/gulf-mobile-ohio'
import { boardGeometry } from '$lib/utils/boardGeometry.js'
import { restingFocus, restingShown } from '$lib/utils/pickFocus.js'
import {
    disposeSessions,
    openSessionOn,
    startTable,
    useLargeBoard
} from '$lib/testing/sessionHarness.js'

useLargeBoard()

afterEach(() => disposeSessions())

// France and Germany are drawn from their own boards, which list no hexes until the printed boards
// are transcribed; the table still opens on them, the map a frame with nothing in it.
const EXPANSION_MAPS: MapId[] = MAP_IDS.filter((mapId) => mapId !== 'south')

describe('the expansion maps', () => {
    for (const mapId of EXPANSION_MAPS) {
        it(`opens a ${mapId} table on its own board, an empty board drawn as a frame with no hexes`, async () => {
            const session = await openSessionOn(startTable(4, mapId))
            expect(session.board).toBe(boardMap(mapId))
            expect(session.board.hexes).toEqual([])
            const geometry = session.geometry
            expect(geometry.hexIds).toEqual([])
            expect(Number.isFinite(geometry.width) && geometry.width > 0).toBe(true)
            expect(Number.isFinite(geometry.height) && geometry.height > 0).toBe(true)
            expect(session.picks).toEqual([])
            expect(session.railroadCards.map((card) => card.railroadId)).toEqual(
                session.board.railroads.map((railroad) => railroad.id)
            )
            expect(session.tableStatus.progress).toBe('Turn 1 · colours on the map 0 of 6')
            expect(session.historyTurns).toEqual([])
            expect(session.actionChoices?.charter).toBe(true)
        })
    }

    it('rests an empty board in view at any frame size, a phone’s included', () => {
        const geometry = boardGeometry(boardMap('france'))
        for (const view of [
            { width: 700, height: 520 },
            { width: 351, height: 572 }
        ]) {
            const shown = restingShown(geometry, view)
            expect([shown.x, shown.y, shown.width, shown.height].every(Number.isFinite)).toBe(true)
            const focus = restingFocus(geometry, view)
            if (focus) {
                expect(Object.values(focus.rect).every(Number.isFinite)).toBe(true)
            }
        }
    })
})
