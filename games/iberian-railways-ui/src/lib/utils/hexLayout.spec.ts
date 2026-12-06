import { describe, expect, it } from 'vitest'
import { HEX_KINDS, HEX_KIND_RULES, IBERIAN_MAP, isUrbanKind } from '@tabletop/iberian-railways'
import { mapTextWidth } from '$lib/fonts/mapMetrics.js'
import {
    HEX_RADIUS,
    hexBox,
    hexCenter,
    hexHalfWidthAt,
    overlaps,
    type BoardRect
} from './boardGeometry.js'
import {
    BAR,
    CUBE_SIZE,
    NAME,
    barBox,
    cubeBox,
    cubeSlots,
    nameBox,
    nameSqueezed,
    nameWidth,
    tagBox
} from './hexLayout.js'
import { isBarKind } from './hexStyle.js'

// Whether a box lies wholly inside a hex drawn round the origin.
function insideHex(box: BoardRect): boolean {
    const top = box.y
    const bottom = box.y + box.height
    return [top, bottom].every(
        (dy) =>
            Math.abs(dy) <= HEX_RADIUS &&
            box.x >= -hexHalfWidthAt(dy) &&
            box.x + box.width <= hexHalfWidthAt(dy)
    )
}

const NAMES = IBERIAN_MAP.hexes.flatMap((hex) => {
    const name = IBERIAN_MAP.nameOf(hex.id)
    return name && isBarKind(hex.kind) ? [name] : []
})

describe('cube slots', () => {
    it('gives each kind as many slots as cubes it holds: two side by side, one in an outer Madrid hex', () => {
        for (const kind of HEX_KINDS) {
            if (HEX_KIND_RULES[kind].capacity === 0) continue
            expect(cubeSlots(kind), kind).toHaveLength(HEX_KIND_RULES[kind].capacity)
        }
    })

    it('keeps every cube inside its hex, clear of the other cube and below the bar', () => {
        for (const kind of HEX_KINDS) {
            const boxes = cubeSlots(kind).map(cubeBox)
            for (const box of boxes) {
                expect(insideHex(box), kind).toBe(true)
                if (isUrbanKind(kind) && isBarKind(kind)) {
                    expect(overlaps(box, barBox()), kind).toBe(false)
                }
            }
            if (boxes.length === 2) {
                expect(overlaps(boxes[0], boxes[1]), kind).toBe(false)
            }
        }
        expect(CUBE_SIZE).toBeGreaterThanOrEqual(12.75)
    })
})

describe('the name bars', () => {
    it('sit inside their hex', () => {
        expect(insideHex(barBox())).toBe(true)
    })

    it('fit every name on its bar, at its own width in the map face and squeezed only past the room', () => {
        for (const name of NAMES) {
            const box = nameBox(name)
            expect(box.x, name).toBeGreaterThanOrEqual(BAR.x)
            expect(box.x + box.width, name).toBeLessThanOrEqual(BAR.x + BAR.width)
            expect(box.y, name).toBeGreaterThanOrEqual(BAR.y)
            expect(box.y + box.height, name).toBeLessThanOrEqual(BAR.y + BAR.height + 0.5)
            const own = mapTextWidth(name, NAME.size)
            expect(nameWidth(name), name).toBe(Math.min(own, NAME.maxWidth))
            expect(nameSqueezed(name), name).toBe(own > NAME.maxWidth)
        }
    })
})

describe('ring tags', () => {
    it('sit inside the hex, clear of the bar, its name and any cube already there, for every figure', () => {
        for (const kind of HEX_KINDS) {
            const capacity = HEX_KIND_RULES[kind].capacity
            for (let here = 0; here < capacity; here++) {
                for (const figure of ['$3', '$4', '$9', '$12', '$53']) {
                    const tag = tagBox(kind, here, figure)
                    expect(insideHex(tag), `${kind} ${here} ${figure}`).toBe(true)
                    if (isBarKind(kind)) {
                        expect(overlaps(tag, barBox()), `${kind} ${figure}`).toBe(false)
                    }
                    for (const cube of cubeSlots(kind).slice(0, here).map(cubeBox)) {
                        expect(overlaps(tag, cube), `${kind} ${here} ${figure}`).toBe(false)
                    }
                }
            }
        }
    })

    it('covers no neighbouring hex’s name bar', () => {
        for (const hex of IBERIAN_MAP.hexes) {
            const centre = hexCenter(hex.id)
            const capacity = HEX_KIND_RULES[hex.kind].capacity
            for (let here = 0; here < capacity; here++) {
                const tag = tagBox(hex.kind, here, '$12')
                const placed = { ...tag, x: tag.x + centre.x, y: tag.y + centre.y }
                for (const other of IBERIAN_MAP.adjacentHexIds(hex.id)) {
                    if (!isBarKind(IBERIAN_MAP.kind(other))) continue
                    const at = hexCenter(other)
                    const bar = barBox()
                    expect(
                        overlaps(placed, { ...bar, x: bar.x + at.x, y: bar.y + at.y }),
                        `${hex.id} beside ${other}`
                    ).toBe(false)
                }
            }
            expect(hexBox(hex.id).width).toBeGreaterThan(0)
        }
    })
})
