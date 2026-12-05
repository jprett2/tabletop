import { describe, expect, it } from 'vitest'
import { Color } from '@tabletop/common'
import { CITY_COLOURS, RAILROAD_IDS, SncfColors } from '@tabletop/sncf'
import { SncfSeatPalette } from '$lib/definitions/seatPalette.js'
import {
    closePairs,
    colourDifference,
    contrast,
    type NamedColour
} from '$lib/testing/colourMetrics.js'
import { declaredTokens, token } from '$lib/testing/paletteSource.js'

function seatEntry(color: Color) {
    const entry = SncfSeatPalette[color]
    if (!entry) throw new Error(`No seat colour for ${color}`)
    return entry
}

const named = (...names: string[]): NamedColour[] =>
    names.map((name) => ({ name, value: token(name) }))

const railroadTokens = RAILROAD_IDS.map((id) => `sn-railroad-${id.replace('railroad.', '')}`)
const cityTokens = CITY_COLOURS.map((colour) => `sn-city-${colour}`)

// Every colour the table draws for no player: the railroads, the board's fills, the city tints and
// badges, the heavy lines, the dim, gold and its fill, the cube halo and the points track's cells.
const NON_PLAYER: NamedColour[] = named(
    ...railroadTokens,
    ...cityTokens,
    'sn-ground',
    'sn-rural',
    'sn-suburb',
    'sn-paris',
    'sn-hex-edge',
    'sn-heavy',
    'sn-dim',
    'sn-badge-white',
    'sn-gold',
    'sn-gold-fill',
    'sn-halo',
    'sn-cell',
    'sn-cell-five',
    'sn-cell-edge'
)

const SEATS: NamedColour[] = SncfColors.map((color) => ({
    name: color,
    value: seatEntry(color).fill
}))

describe('the palette', () => {
    it('declares every colour as a plain hex token', () => {
        for (const [name, value] of declaredTokens()) {
            if (name.startsWith('sn-font') || name === 'sn-radius') continue
            expect(value, name).toMatch(/^#[0-9a-f]{6}$/)
        }
    })

    it('draws each of the six seats in the colour its token names, green as mint', () => {
        expect(SncfColors).toEqual([
            Color.Orange,
            Color.Pink,
            Color.Brown,
            Color.Gray,
            Color.White,
            Color.Green
        ])
        for (const color of SncfColors) {
            expect(seatEntry(color).fill, color).toBe(token(`sn-seat-${color}`))
        }
        expect(token('sn-seat-green')).not.toBe(token('sn-railroad-green'))
    })

    it('keeps every seat at least ΔE 30 from every colour drawn for no player', () => {
        expect(closePairs(30, SEATS, NON_PLAYER)).toEqual([])
    })

    it('keeps every two seats at least ΔE 30 apart, teal and mint included', () => {
        for (const [index, a] of SEATS.entries()) {
            for (const b of SEATS.slice(index + 1)) {
                expect(colourDifference(a.value, b.value), `${a.name} ~ ${b.name}`).toBeGreaterThan(
                    30
                )
            }
        }
    })

    it('keeps gold apart from the Yellow railroad, so a yellow piece never reads as selectable', () => {
        expect(colourDifference(token('sn-gold'), token('sn-railroad-yellow'))).toBeGreaterThan(30)
    })

    it('reads every text at least 4.5:1 on the fill it sits on', () => {
        const pairs: [string, string, string][] = [
            ['band', token('sn-on-band'), token('sn-band')],
            ['ink on panel', token('sn-ink'), token('sn-panel')],
            ['ink on table', token('sn-ink'), token('sn-table')],
            ['muted on panel', token('sn-muted'), token('sn-panel')],
            ['muted on table', token('sn-muted'), token('sn-table')],
            ['ink on hover', token('sn-ink'), token('sn-hover-tint')],
            ['muted on hover', token('sn-muted'), token('sn-hover-tint')],
            ['over limit and Empty on panel', token('sn-over'), token('sn-panel')],
            ['ink on gold fill', token('sn-ink'), token('sn-gold-fill')],
            ['Paris', token('sn-on-paris'), token('sn-paris')],
            ['figure on a track cell', token('sn-cell-figure'), token('sn-cell')],
            ['figure on a fifth cell', token('sn-cell-figure'), token('sn-cell-five')],
            ...cityTokens.map((name): [string, string, string] => [
                `${name} name`,
                token('sn-city-name'),
                token(name)
            ]),
            ['city name on a suburb', token('sn-city-name'), token('sn-suburb')],
            ['city name on a rural hex', token('sn-city-name'), token('sn-rural')],
            ['white badge figure', token('sn-ink'), token('sn-badge-white')],
            ...RAILROAD_IDS.map((id): [string, string, string] => {
                const colour = id.replace('railroad.', '')
                const text = colour === 'yellow' ? token('sn-ink') : token('sn-on-railroad-dark')
                return [`${colour} band, button and badge`, text, token(`sn-railroad-${colour}`)]
            }),
            ...SncfColors.map((color): [string, string, string] => [
                `${color} chip`,
                seatEntry(color).text,
                seatEntry(color).fill
            ])
        ]
        const low = pairs
            .filter(([, text, fill]) => contrast(text, fill) < 4.5)
            .map(([name, text, fill]) => `${name} ${contrast(text, fill).toFixed(2)}`)
        expect(low).toEqual([])
    })

    // Inactive controls are exempt from 4.5:1; a greyed button still reads at 3:1.
    it('reads an inactive control at least 3:1, the floor for disabled controls', () => {
        expect(contrast(token('sn-disabled'), token('sn-disabled-fill'))).toBeGreaterThanOrEqual(3)
    })
})

describe('pieces on the board', () => {
    // A cube is drawn in its railroad's colour with an ink edge inside a pale halo: on a light
    // hex the ink edge stands out, on a dark one the halo.
    it('outlines a railroad cube legibly on every hex: its ink edge or its halo at least 3:1 against the fill', () => {
        const fills = [...cityTokens, 'sn-rural', 'sn-suburb', 'sn-paris']
        const unreadable = fills.filter(
            (name) =>
                Math.max(
                    contrast(token('sn-ink'), token(name)),
                    contrast(token('sn-halo'), token(name))
                ) < 3
        )
        expect(unreadable).toEqual([])
    })

    it('separates each cube’s colour from its edge: the halo or the ink at least 3:1 against every railroad colour', () => {
        const merged = railroadTokens.filter(
            (name) =>
                Math.max(
                    contrast(token('sn-ink'), token(name)),
                    contrast(token('sn-halo'), token(name))
                ) < 3
        )
        expect(merged).toEqual([])
    })

    it('tells a cube from the city it sits on: every railroad at least ΔE 20 from every city tint', () => {
        expect(closePairs(20, named(...railroadTokens), named(...cityTokens))).toEqual([])
    })
})
