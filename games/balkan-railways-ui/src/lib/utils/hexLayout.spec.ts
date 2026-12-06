import { describe, expect, it } from 'vitest'
import { BALKAN_MAP, HEX_KIND_RULES, type HexKind } from '@tabletop/balkan-railways'
import { MAP_FACE, mapTextWidth } from '$lib/fonts/mapMetrics.js'
import { hexHalfWidthAt, overlaps, type BoardRect } from './boardGeometry.js'
import {
    CUBE_SIZE,
    TAG_SIZE,
    cubeBox,
    cubeSlots,
    lineWidth,
    markBox,
    nameBox,
    nameLines,
    tagBox
} from './hexLayout.js'

// The most cubes a hex of the kind holds: Trieste one a player, five at most.
function fullest(kind: HexKind): number {
    const capacity = HEX_KIND_RULES[kind].capacity
    return capacity === 'unlimited' ? 5 : capacity
}

function insideHex(box: BoardRect): boolean {
    const corners = [
        { x: box.x, y: box.y },
        { x: box.x + box.width, y: box.y },
        { x: box.x, y: box.y + box.height },
        { x: box.x + box.width, y: box.y + box.height }
    ]
    return corners.every(({ x, y }) => Math.abs(x) <= hexHalfWidthAt(y))
}

const KINDS = [...new Set(BALKAN_MAP.hexes.map((hex) => hex.kind))].filter(
    (kind) => fullest(kind) > 0
)

describe('cube slots', () => {
    it('draws every cube the same size in every slot', () => {
        for (const kind of KINDS) {
            for (let count = 1; count <= fullest(kind); count++) {
                for (const slot of cubeSlots(kind, count)) {
                    expect(cubeBox(slot).width).toBe(CUBE_SIZE)
                    expect(cubeBox(slot).height).toBe(CUBE_SIZE)
                }
            }
        }
    })

    it('keeps every cube inside its hex and clear of the others and the kind’s mark', () => {
        for (const kind of KINDS) {
            for (let count = 1; count <= fullest(kind); count++) {
                const slots = cubeSlots(kind, count)
                expect(slots, `${kind} ×${count}`).toHaveLength(count)
                const mark = markBox(kind)
                for (const [index, slot] of slots.entries()) {
                    const box = cubeBox(slot)
                    expect(insideHex(box), `${kind} ×${count} cube ${index}`).toBe(true)
                    if (mark) expect(overlaps(box, mark), `${kind} mark`).toBe(false)
                    for (const other of slots.slice(index + 1)) {
                        expect(overlaps(cubeBox(slot), cubeBox(other))).toBe(false)
                    }
                }
            }
        }
    })
})

describe('names under cubes', () => {
    const named = BALKAN_MAP.hexes.flatMap((hex) =>
        'name' in hex && fullest(hex.kind) > 0
            ? [{ hexId: hex.id, kind: hex.kind, name: hex.name }]
            : []
    )

    it('sets every city’s name below the cubes of its fullest hex, so none covers it', () => {
        for (const { kind, name } of named) {
            const box = nameBox(name)
            for (const slot of cubeSlots(kind, fullest(kind))) {
                expect(overlaps(cubeBox(slot), box), name).toBe(false)
            }
        }
    })

    it('keeps the fullest hex of each kind readable: Trieste with five cubes, each city kind with two', () => {
        const kinds = new Set(named.map((hex) => hex.kind))
        expect([...kinds].sort()).toEqual([
            'major-capital',
            'major-city',
            'minor-city',
            'town',
            'trieste'
        ])
        expect(cubeSlots('trieste', 5)).toHaveLength(5)
    })

    it('fits every name’s lines inside its hex', () => {
        for (const { name } of named) {
            for (const line of nameLines(name)) {
                const half = lineWidth(line) / 2
                expect(half, name).toBeLessThanOrEqual(hexHalfWidthAt(line.baseline + 2.2))
            }
        }
    })

    it('measures each line in the map face’s own advances, squeezing only a line that runs past its room', () => {
        for (const { name } of named) {
            for (const line of nameLines(name)) {
                const natural = mapTextWidth(line.text, line.size)
                expect(lineWidth(line), line.text).toBeCloseTo(Math.min(natural, line.maxWidth), 6)
            }
        }
        // Most names fit at their own width; the longest are squeezed a little, not by a fifth.
        const squeezed = named.flatMap(({ name }) =>
            nameLines(name).flatMap((line) => {
                const natural = mapTextWidth(line.text, line.size)
                return natural > line.maxWidth ? [line.maxWidth / natural] : []
            })
        )
        expect(squeezed.length).toBeLessThan(named.length / 4)
        expect(Math.min(...squeezed)).toBeGreaterThan(0.85)
    })

    it('boxes a name by the face’s own capital height and descent', () => {
        for (const name of ['Arad', 'Stara Zagora']) {
            const lines = nameLines(name)
            const first = lines[0]
            const last = lines.at(-1)
            const box = nameBox(name)
            expect(box.y).toBeCloseTo(
                (first?.baseline ?? 0) - (first?.size ?? 0) * MAP_FACE.capital,
                6
            )
            expect(box.y + box.height).toBeCloseTo(
                (last?.baseline ?? 0) + (last?.size ?? 0) * MAP_FACE.descent,
                6
            )
        }
    })
})

describe('ring tags', () => {
    it('sets each tag clear of its hex’s kind mark, wide enough for its figure in the map face', () => {
        const kinds = [...new Set(BALKAN_MAP.hexes.map((hex) => hex.kind))]
        for (const figure of ['$0', '$5', '$12', '$24']) {
            const tag = tagBox(figure)
            expect(tag.width, figure).toBeGreaterThanOrEqual(mapTextWidth(figure, TAG_SIZE) + 6)
            for (const kind of kinds) {
                const mark = markBox(kind)
                if (mark) expect(overlaps(tag, mark), `${figure} on ${kind}`).toBe(false)
            }
            for (const slot of cubeSlots('town', 2)) {
                expect(overlaps(tag, cubeBox(slot)), figure).toBe(false)
            }
        }
    })
})
