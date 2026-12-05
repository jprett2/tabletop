import { describe, expect, it } from 'vitest'
import { Color } from '@tabletop/common'
import { DISTRICT_IDS, RAILROAD_IDS } from '@tabletop/colorado-midland'
import { ColoradoMidlandSeatPalette } from '$lib/definitions/seatPalette.js'
import {
    closePairs,
    colourDifference,
    contrast,
    type NamedColour
} from '$lib/testing/colourMetrics.js'
import { appCss, declaredTokens, token } from '$lib/testing/paletteSource.js'

// Every component's source, to find a class that would change with the site's theme.
const components = import.meta.glob<string>('./components/**/*.svelte', {
    query: '?raw',
    eager: true,
    import: 'default'
})

const SEAT_COLORS = [Color.Orange, Color.Gray, Color.Pink, Color.Black, Color.White] as const

function seatFill(color: Color): string {
    const entry = ColoradoMidlandSeatPalette[color]
    if (!entry) throw new Error(`No seat colour for ${color}`)
    return entry.fill
}

function seatText(color: Color): string {
    const entry = ColoradoMidlandSeatPalette[color]
    if (!entry) throw new Error(`No seat colour for ${color}`)
    return entry.text
}

const named = (...names: string[]): NamedColour[] =>
    names.map((name) => ({ name, value: token(name) }))

const railroadTokens = RAILROAD_IDS.map((id) => `cm-railroad-${id.replace('railroad.', '')}`)
const districtTokens = DISTRICT_IDS.map((id) => `cm-district-${id}`)

// Every colour the table draws for no player: the railroads, the board's fills, the districts, the
// red sides, gold and its fill, the value badge, the cube halo and the pass mark.
const NON_PLAYER: NamedColour[] = named(
    ...railroadTokens,
    ...districtTokens,
    'cm-ground',
    'cm-normal',
    'cm-difficult',
    'cm-pass',
    'cm-pass-peak',
    'cm-city',
    'cm-impassable',
    'cm-gold',
    'cm-gold-fill',
    'cm-badge',
    'cm-halo'
)

describe('the palette', () => {
    it('declares every colour as a plain hex token', () => {
        for (const [name, value] of declaredTokens()) {
            if (name.startsWith('cm-font') || name === 'cm-radius') continue
            expect(value, name).toMatch(/^#[0-9a-f]{6}$/)
        }
    })

    it('draws each seat in the colour its token names', () => {
        expect(seatFill(Color.Orange)).toBe(token('cm-seat-orange'))
        expect(seatFill(Color.Gray)).toBe(token('cm-seat-gray'))
        expect(seatFill(Color.Pink)).toBe(token('cm-seat-pink'))
        expect(seatFill(Color.Black)).toBe(token('cm-seat-black'))
        expect(seatFill(Color.White)).toBe(token('cm-seat-white'))
    })

    it('keeps every seat at least ΔE 30 from every colour drawn for no player', () => {
        const seats = SEAT_COLORS.map((color) => ({ name: color, value: seatFill(color) }))
        expect(closePairs(30, seats, NON_PLAYER)).toEqual([])
    })

    it('keeps the seats apart from one another', () => {
        const seats = SEAT_COLORS.map((color) => ({ name: color, value: seatFill(color) }))
        for (const [index, a] of seats.entries()) {
            for (const b of seats.slice(index + 1)) {
                expect(colourDifference(a.value, b.value), `${a.name} ~ ${b.name}`).toBeGreaterThan(
                    30
                )
            }
        }
    })

    it('keeps gold apart from the Yellow railroad, so a yellow piece never reads as selectable', () => {
        expect(colourDifference(token('cm-gold'), token('cm-railroad-yellow'))).toBeGreaterThan(30)
    })

    it('reads every text at least 4.5:1 on the fill it sits on', () => {
        const pairs: [string, string, string][] = [
            ['band', token('cm-on-band'), token('cm-band')],
            ['ink on panel', token('cm-ink'), token('cm-panel')],
            ['ink on table', token('cm-ink'), token('cm-table')],
            ['muted on panel', token('cm-muted'), token('cm-panel')],
            ['muted on quiet panel', token('cm-muted'), token('cm-panel-quiet')],
            ['ink on hover', token('cm-ink'), token('cm-hover-tint')],
            ['scored on panel', token('cm-scored'), token('cm-panel')],
            ['badge figure', token('cm-on-badge'), token('cm-badge')],
            ['cost tag', token('cm-ink'), token('cm-gold-fill')],
            ['ink on city', token('cm-ink'), token('cm-city')],
            ['ink on gold fill', token('cm-ink'), token('cm-gold-fill')],
            ...RAILROAD_IDS.map((id): [string, string, string] => {
                const colour = id.replace('railroad.', '')
                const text = colour === 'yellow' ? token('cm-ink') : token('cm-on-railroad-dark')
                return [`${colour} band`, text, token(`cm-railroad-${colour}`)]
            }),
            ...DISTRICT_IDS.map((id): [string, string, string] => [
                `${id} name`,
                token(`cm-district-${id}-text`),
                token(`cm-district-${id}`)
            ]),
            ...SEAT_COLORS.map((color): [string, string, string] => [
                `${color} chip`,
                seatText(color),
                seatFill(color)
            ])
        ]
        const low = pairs
            .filter(([, text, fill]) => contrast(text, fill) < 4.5)
            .map(([name, text, fill]) => `${name} ${contrast(text, fill).toFixed(2)}`)
        expect(low).toEqual([])
    })

    // The site's dark theme changes the page round the table, not the table: like a printed board
    // it keeps one look, so its contrast holds in both.
    it('keeps one look in the site’s light and dark themes: no rule for the dark theme, every colour a token of the title root', () => {
        const rules = appCss.replace(/@custom-variant dark[^;]*;/, '')
        expect(rules).not.toMatch(/\.dark\b|prefers-color-scheme/)
        expect(Object.entries(components).filter(([, source]) => /\bdark:/.test(source))).toEqual(
            []
        )
        expect(declaredTokens().size).toBeGreaterThan(40)
    })

    it('reads an inactive control at least 3:1, the floor for disabled controls', () => {
        expect(contrast(token('cm-disabled'), token('cm-disabled-fill'))).toBeGreaterThanOrEqual(3)
    })
})

describe('pieces on the districts', () => {
    // A cube is drawn in its railroad's colour with an ink edge inside a pale halo: on a light
    // district the ink edge stands out, on a dark one the halo.
    it('outlines a railroad cube legibly on every district: its ink edge or its halo at least 3:1 against the fill', () => {
        const unreadable = districtTokens.filter(
            (name) =>
                Math.max(
                    contrast(token('cm-ink'), token(name)),
                    contrast(token('cm-halo'), token(name))
                ) < 3
        )
        expect(unreadable).toEqual([])
    })

    it('outlines a railroad cube legibly on every plain hex and city too', () => {
        for (const name of ['cm-normal', 'cm-difficult', 'cm-pass', 'cm-city']) {
            expect(contrast(token('cm-ink'), token(name)), name).toBeGreaterThanOrEqual(3)
        }
    })

    it('separates each cube’s colour from its edge: the halo or the ink at least 3:1 against every railroad colour', () => {
        const merged = railroadTokens.filter(
            (name) =>
                Math.max(
                    contrast(token('cm-ink'), token(name)),
                    contrast(token('cm-halo'), token(name))
                ) < 3
        )
        expect(merged).toEqual([])
    })

    it('shows the value badge on every district: its ink ring or its white disc at least 3:1 against the fill', () => {
        const unseen = districtTokens.filter(
            (name) =>
                Math.max(
                    contrast(token('cm-badge-ring'), token(name)),
                    contrast(token('cm-badge'), token(name))
                ) < 3
        )
        expect(unseen).toEqual([])
    })

    // Each railroad's cube on each fill it may stand on. Where the cube's colour is near the fill's
    // (Brown on Lake City, Red on Georgetown, Yellow on Crested Butte), the ring round it carries
    // it: the pale halo on a dark fill, the ink edge on a light one.
    it('reads every railroad cube on every district and terrain fill: its colour ΔE 20 from the fill, or a ring at least 3:1 against both', () => {
        const fills = [...districtTokens, 'cm-normal', 'cm-difficult', 'cm-pass', 'cm-city']
        const lost = railroadTokens.flatMap((cube) =>
            fills.flatMap((fill) => {
                const [cubeColour, fillColour] = [token(cube), token(fill)]
                if (colourDifference(cubeColour, fillColour) >= 20) return []
                const ringed = ['cm-halo', 'cm-ink'].some(
                    (ring) =>
                        contrast(token(ring), fillColour) >= 3 &&
                        contrast(token(ring), cubeColour) >= 3
                )
                return ringed ? [] : [`${cube} on ${fill}`]
            })
        )
        expect(lost).toEqual([])
    })

    it('tells the districts apart from each other', () => {
        const districts = named(...districtTokens)
        for (const [index, a] of districts.entries()) {
            for (const b of districts.slice(index + 1)) {
                expect(colourDifference(a.value, b.value), `${a.name} ~ ${b.name}`).toBeGreaterThan(
                    20
                )
            }
        }
    })
})
