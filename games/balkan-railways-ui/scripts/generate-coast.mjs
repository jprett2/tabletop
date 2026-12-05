// Writes src/lib/data/coast.ts: the land and shore the atlas look draws round the board, in the
// board's grid units (a hex radius of 30), from outlines in degrees. Run it once after changing
// an outline: node scripts/generate-coast.mjs
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { format, resolveConfig } from 'prettier'

const HEX_RADIUS = 30
// Degrees to grid units: the board's rows run from about 47.55° N, at 0.31° of latitude a hex
// radius, longitude shortened at 44.5° N.
const ORIGIN = { lon: 13.2, lat: 47.55 }
const UNITS_PER_DEGREE = HEX_RADIUS / 0.31
const LONGITUDE_SCALE = Math.cos((44.5 * Math.PI) / 180)

// A point the frame never reaches: the outline closes through it, and no shore is drawn to it.
const far = (lon, lat) => ({ lon, lat, far: true })
const at = (lon, lat) => ({ lon, lat, far: false })
const shore = (points) => points.map(([lon, lat]) => at(lon, lat))

// The Balkans with the land round them: Austria and Hungary to the north, Moldova and Anatolia to
// the east, Greece to the south.
const BALKANS = [
    far(0, 62),
    far(45, 62),
    far(45, 46.6),
    ...shore([
        [30.7, 46.5],
        [29.7, 45.3],
        [29.6, 44.85],
        [28.9, 44.6],
        [28.65, 44.2],
        [28.6, 43.75],
        [28.15, 43.4],
        [27.95, 43.2],
        [27.9, 42.75],
        [27.5, 42.45],
        [27.75, 42.2],
        [28.0, 41.95],
        [28.45, 41.7],
        [29.05, 41.3],
        [29.12, 41.1],
        [29.5, 41.18],
        [30.4, 41.15],
        [31.5, 41.3],
        [33.0, 41.9],
        [35.0, 42.0],
        [36.5, 41.5]
    ]),
    far(45, 41.3),
    far(45, 33),
    ...shore([
        [36.0, 36.2],
        [32.0, 36.1],
        [30.6, 36.8],
        [29.1, 36.6],
        [28.0, 36.8],
        [27.3, 37.0],
        [27.2, 37.9],
        [26.3, 38.3],
        [26.9, 38.4],
        [26.7, 38.9],
        [26.9, 39.4],
        [26.1, 39.5],
        [26.4, 40.1],
        [27.5, 40.4],
        [28.5, 40.4],
        [29.3, 40.45],
        [29.9, 40.72],
        [29.4, 40.78],
        [29.0, 40.92],
        [28.4, 40.88],
        [27.6, 40.94],
        [27.1, 40.7],
        [26.6, 40.4],
        [26.2, 40.05],
        [26.1, 40.6],
        [26.0, 40.82],
        [25.5, 40.88],
        [25.0, 40.96],
        [24.6, 40.9],
        [24.3, 40.86],
        [23.9, 40.72],
        [23.6, 40.5],
        [23.8, 40.2],
        [23.3, 39.95],
        [22.9, 40.2],
        [22.85, 40.5],
        [22.6, 40.3],
        [22.6, 39.7],
        [23.0, 39.1],
        [23.4, 38.6],
        [24.0, 38.2],
        [23.9, 37.7],
        [23.1, 37.9],
        [23.2, 37.3],
        [22.8, 36.5],
        [22.4, 36.6],
        [21.7, 36.8],
        [21.6, 37.6],
        [21.1, 37.8],
        [21.4, 38.3],
        [20.8, 38.8],
        [20.2, 39.6],
        [19.9, 40.0],
        [19.4, 40.35],
        [19.45, 40.9],
        [19.5, 41.3],
        [19.45, 41.8],
        [19.1, 42.05],
        [18.55, 42.4],
        [18.1, 42.62],
        [17.6, 42.92],
        [17.0, 43.2],
        [16.45, 43.48],
        [15.95, 43.6],
        [15.6, 43.85],
        [15.2, 44.1],
        [14.95, 44.5],
        [14.85, 44.9],
        [14.55, 45.25],
        [14.3, 45.35],
        [14.15, 45.05],
        [13.9, 44.85],
        [13.6, 45.1],
        [13.55, 45.5],
        [13.75, 45.62],
        [13.55, 45.78],
        [13.1, 45.75],
        [12.4, 45.5]
    ]),
    far(0, 45.0)
]

// Italy across the Adriatic.
const ITALY = [
    far(0, 45.3),
    ...shore([
        [12.4, 45.5],
        [12.3, 45.2],
        [12.6, 44.6],
        [13.6, 43.6],
        [14.2, 42.6],
        [15.2, 41.95],
        [16.1, 41.95],
        [15.9, 41.5],
        [17.2, 41.0],
        [18.1, 40.5],
        [18.5, 40.15],
        [18.4, 39.8],
        [17.4, 40.3],
        [16.9, 40.45],
        [16.6, 39.8],
        [17.1, 39.0],
        [16.5, 38.4],
        [16.0, 37.9],
        [15.6, 38.2],
        [15.8, 38.9],
        [15.6, 40.0],
        [14.9, 40.3],
        [14.3, 40.8],
        [13.7, 41.2],
        [12.5, 41.7],
        [11.1, 42.4],
        [10.5, 43.0],
        [10.2, 43.9],
        [8.8, 44.4],
        [7.5, 43.8]
    ]),
    far(0, 43.5)
]

function grid({ lon, lat }) {
    return {
        x: (lon - ORIGIN.lon) * LONGITUDE_SCALE * UNITS_PER_DEGREE,
        y: (ORIGIN.lat - lat) * UNITS_PER_DEGREE
    }
}

function random(seed) {
    let state = seed >>> 0
    return () => (state = (state * 1664525 + 1013904223) >>> 0) / 4294967296
}

// Each shore edge split into steps of about 7 units, every step pushed off the straight line by
// seeded noise; an edge to a far point stays straight. Returns the points, each marked whether
// the edge leaving it is shore.
function roughen(outline, seed) {
    const next = random(seed)
    const points = []
    for (let index = 0; index < outline.length; index++) {
        const from = outline[index]
        const to = outline[(index + 1) % outline.length]
        const a = grid(from)
        const b = grid(to)
        const isShore = !from.far && !to.far
        if (!isShore) {
            points.push({ ...a, shore: false })
            continue
        }
        const length = Math.hypot(b.x - a.x, b.y - a.y)
        const steps = Math.max(1, Math.round(length / 7))
        const normal = { x: -(b.y - a.y) / length, y: (b.x - a.x) / length }
        for (let step = 0; step < steps; step++) {
            const t = step / steps
            const push =
                step === 0 ? 0 : (next() - 0.5) * 5.5 + Math.sin((index * 7 + step) * 0.9) * 1.6
            points.push({
                x: a.x + (b.x - a.x) * t + normal.x * push,
                y: a.y + (b.y - a.y) * t + normal.y * push,
                shore: true
            })
        }
    }
    return points
}

const round = (value) => Math.round(value * 10) / 10
const pair = ({ x, y }) => `${round(x)} ${round(y)}`

function fillPath(points) {
    return `M${points.map(pair).join('L')}Z`
}

// The shore alone, as open runs: a run starts at a point whose edge is shore and ends at the
// point that edge reaches.
function shorePath(points) {
    const runs = []
    let run = []
    for (let index = 0; index < points.length; index++) {
        const point = points[index]
        if (point.shore) {
            if (run.length === 0) run.push(point)
            run.push(points[(index + 1) % points.length])
        } else if (run.length > 0) {
            runs.push(run)
            run = []
        }
    }
    if (run.length > 0) runs.push(run)
    return runs.map((points) => `M${points.map(pair).join('L')}`).join('')
}

const lands = [roughen(BALKANS, 7), roughen(ITALY, 11)]

const source = `// Written by scripts/generate-coast.mjs; change the outlines there and run it again.
// The atlas look's land and shore round the board, in the board's grid units.

import type { Point } from '@tabletop/common'

// Each land's outline, closed, for drawing it and for telling land from sea.
export const LAND_OUTLINES: readonly (readonly Point[])[] = ${JSON.stringify(
    lands.map((points) => points.map(({ x, y }) => ({ x: round(x), y: round(y) })))
)}

// The same lands as filled paths.
export const LAND_PATHS: readonly string[] = ${JSON.stringify(lands.map(fillPath))}

// The shores alone, the outline's edges to the frame's far side left out.
export const SHORE_PATHS: readonly string[] = ${JSON.stringify(lands.map(shorePath))}
`

// Written as the repository's formatter would leave it, so a commit changes nothing.
const target = fileURLToPath(new URL('../src/lib/data/coast.ts', import.meta.url))
const formatted = await format(source, {
    ...(await resolveConfig(target)),
    filepath: target
})
writeFileSync(target, formatted)
console.log(
    `coast.ts: ${formatted.length} bytes, ${lands.map((points) => points.length).join(' + ')} points`
)
