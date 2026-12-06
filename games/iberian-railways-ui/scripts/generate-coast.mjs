// Writes src/lib/data/coast.ts: what the atlas look draws round and under the hexes, in the
// board's grid units (a hex radius of 30): the lands with their shores, the Pyrenees border, the
// rivers, the places geography names may go, and each hex's terrain with its softened fill. Run
// it once after changing an outline or a terrain zone, with the logic package built:
//     node scripts/generate-coast.mjs
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { format, resolveConfig } from 'prettier'
import { IBERIAN_MAP, hexCoordinates } from '@tabletop/iberian-railways'

const HEX_RADIUS = 30
const HEX_WIDTH = Math.sqrt(3) * HEX_RADIUS

// Degrees to kilometres, equirectangular at 40° N, from a corner north-west of the peninsula.
const ORIGIN = { lon: -10.4, lat: 44.4 }
const KM_PER_DEGREE = { lon: 85.3, lat: 111.2 }
// A hex is 62 km across its flats.
const UNITS_PER_KM = HEX_RADIUS / (62 / Math.sqrt(3))
// Hex row 0, doubled column 0 sits this far in from the origin, in grid units.
const FIRST_HEX = { x: 15, y: 15 }
// The board's grid starts at the first row and column the map uses, half a hex in and a radius
// down from that hex's centre.
const ROW_SHIFT = Math.min(...IBERIAN_MAP.hexes.map((hex) => hexCoordinates(hex.id).row))
const COLUMN_SHIFT = Math.min(...IBERIAN_MAP.hexes.map((hex) => hexCoordinates(hex.id).dcol))
const GRID_ORIGIN = {
    x: FIRST_HEX.x + (HEX_WIDTH * COLUMN_SHIFT) / 2 - HEX_WIDTH / 2,
    y: FIRST_HEX.y + 1.5 * HEX_RADIUS * ROW_SHIFT - HEX_RADIUS
}

function grid([lat, lon]) {
    return {
        x: (lon - ORIGIN.lon) * KM_PER_DEGREE.lon * UNITS_PER_KM - GRID_ORIGIN.x,
        y: (ORIGIN.lat - lat) * KM_PER_DEGREE.lat * UNITS_PER_KM - GRID_ORIGIN.y
    }
}

function degreesOf({ row, dcol }) {
    const x = FIRST_HEX.x + (HEX_WIDTH * dcol) / 2
    const y = FIRST_HEX.y + 1.5 * HEX_RADIUS * row
    return [
        ORIGIN.lat - y / UNITS_PER_KM / KM_PER_DEGREE.lat,
        ORIGIN.lon + x / UNITS_PER_KM / KM_PER_DEGREE.lon
    ]
}

// Mainland Iberia, clockwise from the French border on the Bay of Biscay, as [lat, lon].
const IBERIA = [
    [43.37, -1.79],
    [43.33, -2.5],
    [43.42, -3.2],
    [43.46, -3.8],
    [43.5, -4.6],
    [43.55, -5.66],
    [43.66, -5.85],
    [43.56, -6.4],
    [43.54, -7.04],
    [43.79, -7.69],
    [43.5, -8.2],
    [43.37, -8.4],
    [43.2, -9.0],
    [42.88, -9.27],
    [42.6, -9.05],
    [42.23, -8.82],
    [41.87, -8.87],
    [41.5, -8.78],
    [41.15, -8.67],
    [40.64, -8.75],
    [40.15, -8.87],
    [39.7, -9.05],
    [39.36, -9.4],
    [38.78, -9.5],
    [38.69, -9.25],
    [38.62, -9.12],
    [38.48, -9.18],
    [38.49, -8.9],
    [38.2, -8.8],
    [37.95, -8.87],
    [37.5, -8.8],
    [37.02, -8.99],
    [37.1, -8.67],
    [37.0, -7.93],
    [37.17, -7.4],
    [37.21, -6.95],
    [36.9, -6.4],
    [36.53, -6.29],
    [36.2, -6.0],
    [36.01, -5.6],
    [36.14, -5.35],
    [36.5, -4.9],
    [36.72, -4.42],
    [36.75, -3.6],
    [36.71, -2.9],
    [36.84, -2.46],
    [36.72, -2.19],
    [37.1, -1.85],
    [37.6, -0.98],
    [37.63, -0.69],
    [38.05, -0.65],
    [38.35, -0.48],
    [38.73, 0.23],
    [39.05, -0.15],
    [39.47, -0.33],
    [39.98, -0.03],
    [40.4, 0.4],
    [40.72, 0.87],
    [41.12, 1.25],
    [41.25, 1.8],
    [41.38, 2.18],
    [41.7, 2.85],
    [42.0, 3.2],
    [42.32, 3.32],
    [42.43, 3.17],
    [42.48, 2.5],
    [42.47, 1.8],
    [42.6, 1.0],
    [42.72, 0.3],
    [42.8, -0.3],
    [42.95, -0.8],
    [43.05, -1.35],
    [43.25, -1.6]
]
// Southern France, from the Biscay border round to the Mediterranean one and out past the frame.
const FRANCE = [
    [43.37, -1.79],
    [43.25, -1.6],
    [43.05, -1.35],
    [42.95, -0.8],
    [42.8, -0.3],
    [42.72, 0.3],
    [42.6, 1.0],
    [42.47, 1.8],
    [42.48, 2.5],
    [42.43, 3.17],
    [42.75, 3.05],
    [43.1, 3.1],
    [43.3, 3.5],
    [43.4, 4.2],
    [43.45, 4.8],
    [43.35, 5.3],
    [43.1, 6.0],
    [43.3, 7.0],
    [45.5, 8],
    [45.5, -1.25],
    [44.6, -1.25],
    [44.0, -1.35],
    [43.6, -1.5]
]
// North Africa along the frame's foot.
const AFRICA = [
    [35.77, -5.93],
    [35.6, -6.05],
    [35.0, -6.3],
    [34.3, -6.7],
    [33.0, -8.5],
    [33.0, 8.0],
    [36.9, 8.0],
    [36.8, 5.0],
    [36.75, 3.06],
    [36.5, 1.5],
    [36.0, 0.3],
    [35.7, -0.63],
    [35.2, -2.0],
    [35.3, -2.95],
    [35.2, -3.9],
    [35.2, -4.4],
    [35.6, -5.25],
    [35.89, -5.32]
]
// Mallorca, Menorca and Ibiza.
const ISLANDS = [
    [
        [39.95, 2.65],
        [39.85, 3.15],
        [39.75, 3.45],
        [39.4, 3.3],
        [39.3, 2.95],
        [39.55, 2.4],
        [39.75, 2.5]
    ],
    [
        [40.05, 3.8],
        [40.08, 4.3],
        [39.85, 4.28],
        [39.95, 3.85]
    ],
    [
        [39.1, 1.4],
        [39.05, 1.6],
        [38.88, 1.55],
        [38.85, 1.3],
        [38.98, 1.22]
    ]
]
// The Ebro, Duero, Tajo, Guadiana, Guadalquivir and Miño.
const RIVERS = [
    [
        [43.0, -4.1],
        [42.6, -3.2],
        [42.47, -2.45],
        [42.06, -1.6],
        [41.65, -0.88],
        [41.3, 0.1],
        [41.0, 0.45],
        [40.72, 0.86]
    ],
    [
        [41.95, -2.9],
        [41.65, -3.8],
        [41.52, -4.72],
        [41.5, -5.75],
        [41.15, -6.6],
        [41.12, -7.4],
        [41.14, -8.65]
    ],
    [
        [40.4, -1.8],
        [40.05, -3.0],
        [39.86, -4.02],
        [39.95, -5.2],
        [39.65, -6.4],
        [39.45, -7.4],
        [39.2, -8.2],
        [38.9, -8.95]
    ],
    [
        [39.0, -3.0],
        [39.1, -4.0],
        [38.95, -5.8],
        [38.88, -6.97],
        [38.4, -7.4],
        [37.7, -7.55],
        [37.18, -7.4]
    ],
    [
        [37.9, -2.9],
        [38.0, -3.8],
        [37.88, -4.78],
        [37.55, -5.6],
        [37.38, -5.99],
        [36.8, -6.35]
    ],
    [
        [43.1, -7.6],
        [42.34, -7.86],
        [41.9, -8.85]
    ]
]

// Geography names and the places each may sit, in order of preference.
const NAMES = [
    {
        text: 'Atlantic Ocean',
        on: 'sea',
        at: [
            [36.6, -9.3],
            [37.4, -9.9],
            [40.0, -10.2]
        ]
    },
    {
        text: 'Bay of Biscay',
        on: 'sea',
        at: [
            [43.85, -4.6],
            [43.9, -5.2],
            [44.05, -5.5]
        ]
    },
    {
        text: 'Mediterranean Sea',
        on: 'sea',
        at: [
            [37.6, 2.0],
            [37.2, 1.0]
        ]
    },
    {
        text: 'France',
        on: 'land',
        at: [
            [43.9, 1.4],
            [44.0, 2.4]
        ]
    },
    {
        text: 'Africa',
        on: 'land',
        at: [
            [35.1, -3.6],
            [35.0, -2.5]
        ]
    },
    {
        text: 'Balearic Islands',
        on: 'sea',
        at: [
            [40.4, 3.15],
            [38.6, 2.4]
        ]
    }
]

// The terrain zone at a place, for the atlas look's hex colours.
function terrainAt(lat, lon) {
    const near = (points, reach) =>
        points.some(([a, b]) => Math.hypot((lat - a) * 1.3, lon - b) < reach)
    if (lat > 42.6 && lon < -1.8) return 'green'
    if (lat > 41.3 && lon < -7.6) return 'green'
    if (
        near(
            [
                [42.65, 0.0],
                [42.55, 1.4],
                [42.75, -0.9]
            ],
            0.75
        )
    )
        return 'mountain'
    if (
        near(
            [
                [40.3, -7.5],
                [40.3, -5.3],
                [40.85, -3.9]
            ],
            0.45
        )
    )
        return 'mountain'
    if (
        near(
            [
                [37.05, -3.3],
                [37.3, -2.6]
            ],
            0.45
        )
    )
        return 'mountain'
    if (
        near(
            [
                [40.8, -1.6],
                [40.2, -1.1],
                [41.6, -2.4]
            ],
            0.45
        )
    )
        return 'upland'
    if (lat < 38.2 && lon > -2.9) return 'arid'
    if (lon > -0.7 && lat < 40.6 && lat > 38.3) return 'huerta'
    if (lat > 41.0 && lat < 42.3 && lon > -1.8 && lon < 0.8) return 'steppe'
    if (lat < 38.3 && lon > -6.6 && lon < -3.0) return 'olive'
    if (lon < -6.0 && lat < 39.8) return 'dehesa'
    if (lon < -7.6) return 'pine'
    if (lat > 42.2) return 'upland'
    if (lon > 0.8) return 'scrub'
    return 'meseta'
}

// The terrain colours, the same as the atlas tokens in src/app.css (a spec holds them equal).
const TERRAIN_FILL = {
    green: '#a9c68c',
    pine: '#b6c98e',
    mountain: '#c6b496',
    upland: '#d3c49e',
    meseta: '#e6d6a4',
    steppe: '#e2d0a6',
    huerta: '#bccf92',
    arid: '#e8cfa4',
    olive: '#cccc94',
    dehesa: '#c4c98f',
    scrub: '#c2c896'
}
// A hex's own terrain counts this much against the mean of its neighbours'.
const OWN_SHARE = 0.62

function random(seed) {
    let state = seed >>> 0
    return () => (state = (state * 1664525 + 1013904223) >>> 0) / 4294967296
}

// Each edge split into steps of about `step` km, every step pushed off the straight line by
// smooth seeded noise, tapered to nothing at the edge's ends; an edge `keep` names stays straight.
function natural(ring, seed, step, amplitude, closed, keep = () => false) {
    const points = ring.map(([lat, lon]) => ({
        x: (lon - ORIGIN.lon) * KM_PER_DEGREE.lon,
        y: (ORIGIN.lat - lat) * KM_PER_DEGREE.lat
    }))
    const next = random(seed)
    const phase = [next() * 6.28, next() * 6.28, next() * 6.28]
    const out = []
    let along = 0
    const edges = closed ? points.length : points.length - 1
    for (let index = 0; index < edges; index++) {
        const from = points[index]
        const to = points[(index + 1) % points.length]
        const length = Math.hypot(to.x - from.x, to.y - from.y)
        const steps = Math.max(1, Math.round(length / step))
        const normal = { x: -(to.y - from.y) / (length || 1), y: (to.x - from.x) / (length || 1) }
        const straight = keep(ring[index], ring[(index + 1) % ring.length])
        for (let stepIndex = 0; stepIndex < steps; stepIndex++) {
            const t = stepIndex / steps
            along += length / steps
            const push = straight
                ? 0
                : amplitude *
                  (Math.sin(along / 23 + phase[0]) * 0.55 +
                      Math.sin(along / 9.1 + phase[1]) * 0.3 +
                      Math.sin(along / 3.7 + phase[2]) * 0.15 +
                      (next() - 0.5) * 0.35)
            const taper = stepIndex === 0 ? 0 : Math.sin(Math.PI * t) ** 0.3
            out.push({
                x: from.x + (to.x - from.x) * t + normal.x * push * taper,
                y: from.y + (to.y - from.y) * t + normal.y * push * taper,
                shore: !straight
            })
        }
    }
    if (!closed) out.push({ ...points[points.length - 1], shore: true })
    return out.map((each) => ({
        ...grid([ORIGIN.lat - each.y / KM_PER_DEGREE.lat, ORIGIN.lon + each.x / KM_PER_DEGREE.lon]),
        shore: each.shore
    }))
}

// An edge out at the frame's far side: north of 45° N, east of 7.9° E or south of 33.5° N.
const farOut = ([lat, lon]) => lat >= 45 || lon >= 7.9
const farEdge = (a, b) =>
    (farOut(a) && farOut(b)) || (a[0] <= 33.5 && b[0] <= 33.5) || (a[1] >= 7.9 && b[1] >= 7.9)

const iberiaEnd = IBERIA.findIndex(([lat, lon]) => lat === 42.43 && lon === 3.17)
const franceStart = FRANCE.findIndex(([lat, lon]) => lat === 42.43 && lon === 3.17)
// Iberia and France as one land, the border drawn on it as a dashed line.
const MAINLAND = [...IBERIA.slice(0, iberiaEnd + 1), ...FRANCE.slice(franceStart + 1)]

const lands = [
    natural(MAINLAND, 7, 7, 3.2, true, farEdge),
    natural(AFRICA, 11, 7, 3.2, true, farEdge),
    ...ISLANDS.map((ring, index) => natural(ring, 21 + index, 4, 1.6, true))
]
const border = natural(FRANCE.slice(0, franceStart + 1), 3, 8, 2.2, false)
const rivers = RIVERS.map((river) => natural(river, 5, 6, 1.2, false))

const round = (value) => Math.round(value * 10) / 10
const pair = ({ x, y }) => `${round(x)} ${round(y)}`
const point = ({ x, y }) => ({ x: round(x), y: round(y) })

function fillPath(points) {
    return `M${points.map(pair).join('L')}Z`
}

function openPath(points) {
    return `M${points.map(pair).join('L')}`
}

// The shore alone, as open runs: a run starts at a point whose edge is shore and ends at the
// point that edge reaches.
function shorePath(points) {
    const runs = []
    let run = []
    for (let index = 0; index < points.length; index++) {
        const each = points[index]
        if (each.shore) {
            if (run.length === 0) run.push(each)
            run.push(points[(index + 1) % points.length])
        } else if (run.length > 0) {
            runs.push(run)
            run = []
        }
    }
    if (run.length > 0) runs.push(run)
    return runs.map(openPath).join('')
}

const toRgb = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
const toHex = (rgb) =>
    `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`

const hexTerrain = Object.fromEntries(
    IBERIAN_MAP.hexes.map((hex) => [hex.id, terrainAt(...degreesOf(hexCoordinates(hex.id)))])
)
const hexFill = Object.fromEntries(
    IBERIAN_MAP.hexes.map((hex) => {
        const own = toRgb(TERRAIN_FILL[hexTerrain[hex.id]])
        const around = IBERIAN_MAP.adjacentHexIds(hex.id).map((id) =>
            toRgb(TERRAIN_FILL[hexTerrain[id]])
        )
        const mean =
            around.length === 0
                ? own
                : [0, 1, 2].map(
                      (channel) =>
                          around.reduce((sum, rgb) => sum + rgb[channel], 0) / around.length
                  )
        return [
            hex.id,
            toHex(
                [0, 1, 2].map(
                    (channel) => own[channel] * OWN_SHARE + mean[channel] * (1 - OWN_SHARE)
                )
            )
        ]
    })
)

const source = `// Written by scripts/generate-coast.mjs; change the outlines or terrain zones there and run it
// again. The atlas look's ground, in the board's grid units.

import type { Point } from '@tabletop/common'
import type { HexId } from '@tabletop/iberian-railways'

export type Terrain = ${Object.keys(TERRAIN_FILL)
    .map((name) => `'${name}'`)
    .join(' | ')}

// A hex's own terrain counts this much against the mean of its neighbours' in its atlas fill.
export const OWN_TERRAIN_SHARE = ${OWN_SHARE}

// Each land's outline, closed: the mainland with France, North Africa, then the three islands.
export const LAND_OUTLINES: readonly (readonly Point[])[] = ${JSON.stringify(
    lands.map((points) => points.map(point))
)}

// The peninsula's own outline, unroughened, for keeping a land name off it.
export const PENINSULA: readonly Point[] = ${JSON.stringify(IBERIA.map((each) => point(grid(each))))}

// The same lands as filled paths.
export const LAND_PATHS: readonly string[] = ${JSON.stringify(lands.map(fillPath))}

// The shores alone, the edges out at the frame's far side left out.
export const SHORE_PATHS: readonly string[] = ${JSON.stringify(lands.map(shorePath))}

// The land border along the Pyrenees.
export const BORDER_PATH = ${JSON.stringify(openPath(border))}

// The rivers, as thin open lines.
export const RIVER_PATHS: readonly string[] = ${JSON.stringify(rivers.map(openPath))}

// Each geography name, whether it names sea or land, and the places it may sit, best first.
export const GEO_NAME_PLACES: readonly {
    text: string
    on: 'sea' | 'land'
    at: readonly Point[]
}[] = ${JSON.stringify(
    NAMES.map(({ text, on, at }) => ({ text, on, at: at.map((each) => point(grid(each))) }))
)}

// The terrain at each hex's place.
export const HEX_TERRAIN: Readonly<Record<HexId, Terrain>> = ${JSON.stringify(hexTerrain)}

// Each hex's atlas fill: its terrain's colour mixed with the mean of its neighbours'.
export const HEX_ATLAS_FILL: Readonly<Record<HexId, string>> = ${JSON.stringify(hexFill)}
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
