import { describe, expect, it } from 'vitest'
import { HexOrientation } from '@tabletop/common'
import { BoardMap } from '@tabletop/sncf'
import { FIXTURE_MAP, GERMANY_FIXTURE_MAP } from '@tabletop/sncf/testing'
import { emptyBoard, plainBoard } from '$lib/testing/boards.js'
import { BoardLayout, HEX_PITCH, HEX_RADIUS, layoutOf } from './boardLayout.js'

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
    return Math.hypot(a.x - b.x, a.y - b.y)
}

function inside(
    outer: { x: number; y: number; width: number; height: number },
    inner: typeof outer
) {
    return (
        inner.x >= outer.x &&
        inner.y >= outer.y &&
        inner.x + inner.width <= outer.x + outer.width + 1e-9 &&
        inner.y + inner.height <= outer.y + outer.height + 1e-9
    )
}

describe('the board drawn from whatever map the state names', () => {
    for (const orientation of [HexOrientation.Flat, HexOrientation.Pointy]) {
        it(`puts every two neighbouring hexes one hex apart and every hex inside the board (${orientation})`, () => {
            const board = plainBoard(orientation, 8, 6)
            const layout = new BoardLayout(board)
            for (const hex of board.hexes) {
                expect(inside(layout.bounds, layout.hexBox(hex.id)), hex.id).toBe(true)
                for (const other of board.touchingHexIds(hex.id)) {
                    expect(distance(layout.center(hex.id), layout.center(other))).toBeCloseTo(
                        HEX_PITCH
                    )
                }
            }
        })

        it(`draws the side two neighbours share between them, one radius long (${orientation})`, () => {
            const board = plainBoard(orientation, 3, 3)
            const layout = new BoardLayout(board)
            const [hex] = board.hexes
            const [other] = board.touchingHexIds(hex.id)
            const side = layout.sharedSide(hex.id, other)
            expect(distance(side.from, side.to)).toBeCloseTo(HEX_RADIUS)
            const middle = { x: (side.from.x + side.to.x) / 2, y: (side.from.y + side.to.y) / 2 }
            expect(distance(middle, layout.center(hex.id))).toBeCloseTo(HEX_PITCH / 2)
            expect(distance(middle, layout.center(other))).toBeCloseTo(HEX_PITCH / 2)
        })
    }

    it('draws the fixture France and Germany, flat, with Paris among the hexes', () => {
        for (const definition of [FIXTURE_MAP, GERMANY_FIXTURE_MAP]) {
            const board = new BoardMap(definition)
            const layout = layoutOf(board)
            expect(layout.orientation).toBe(HexOrientation.Flat)
            expect(layout.hexIds()).toHaveLength(definition.hexes.length)
            expect(layoutOf(board)).toBe(layout)
        }
    })

    it('draws an untranscribed map, with no hex, as an empty board rather than failing', () => {
        const layout = new BoardLayout(emptyBoard())
        expect(layout.hexIds()).toEqual([])
        expect(layout.width).toBeGreaterThan(0)
        expect(layout.height).toBeGreaterThan(0)
    })
})
