import { afterEach, describe, expect, it } from 'vitest'
import { Color } from '@tabletop/common'
import { IBERIAN_MAP, IberianRailwaysRuntime } from '@tabletop/iberian-railways'
import { HEX_ATLAS_FILL, HEX_TERRAIN, OWN_TERRAIN_SHARE } from '$lib/data/coast.js'
import { IberianRailwaysGameColorizer } from '$lib/definitions/colorizer.js'
import { IberianRailwaysSeatPalette } from '$lib/definitions/seatPalette.js'
import {
    closePairs,
    colourDifference,
    contrast,
    type NamedColour
} from '$lib/testing/colourMetrics.js'
import { appCss, declaredTokens, token } from '$lib/testing/paletteSource.js'
import { disposeSessions, openSessionAsViewer, startTable } from '$lib/testing/sessionHarness.js'

// Every component's source, to find a class that would change with the site's theme.
const components = import.meta.glob<string>('./components/**/*.svelte', {
    query: '?raw',
    eager: true,
    import: 'default'
})

afterEach(() => disposeSessions())

function seat(color: Color): { fill: string; text: string } {
    const entry = IberianRailwaysSeatPalette[color]
    if (!entry) throw new Error(`No seat colour for ${color}`)
    return entry
}

const named = (...names: string[]): NamedColour[] =>
    names.map((name) => ({ name, value: token(name) }))

const TERRAINS = [
    'green',
    'pine',
    'mountain',
    'upland',
    'meseta',
    'steppe',
    'huerta',
    'arid',
    'olive',
    'dehesa',
    'scrub'
] as const

// Every colour the board fills or rings with for no player, in either look: the classic land,
// the terrain and Madrid fills, every softened atlas hex, the bars, the hills and river rings,
// gold, the ring tag, the grid, the coast's lines and both grounds. Inks are never a filled shape
// on the map, only text and hairlines (the contract's colour tokens), and the dim is a
// translucent layer over the hexes, so neither is a colour a cube could be taken for.
const NON_PLAYER: NamedColour[] = [
    ...named(
        'br-rural',
        'br-hex-edge',
        'br-hills',
        'br-river',
        'br-town',
        'br-minor-city',
        'br-major-city',
        'br-lisbon',
        'br-madrid',
        'br-madrid-inner',
        'br-madrid-edge',
        'br-tag',
        'br-gold',
        'br-gold-fill',
        'br-ground',
        'br-atlas-grid',
        'br-sea',
        'br-sea-line',
        'br-land',
        'br-shore',
        'br-atlas-river',
        'br-border',
        ...TERRAINS.map((terrain) => `br-atlas-${terrain}`)
    ),
    ...Object.entries(HEX_ATLAS_FILL).map(([hexId, value]) => ({ name: `atlas ${hexId}`, value }))
]

const seats = (): NamedColour[] =>
    IberianRailwaysRuntime.playerColors.map((color) => ({ name: color, value: seat(color).fill }))

// The contract's colour tokens: seats, board, both grounds and the interface.
const SWATCH_ROW: Readonly<Record<string, string>> = {
    'br-seat-orange': '#f47c20',
    'br-seat-gray': '#139e9a',
    'br-seat-pink': '#e0479a',
    'br-seat-black': '#30343b',
    'br-seat-green': '#1f7a3f',
    'br-rural': '#d9e8bf',
    'br-hills': '#8a5a2b',
    'br-river': '#3b82c4',
    'br-town': '#f3d43c',
    'br-minor-city': '#7d4fa3',
    'br-major-city': '#c8372d',
    'br-lisbon': '#1f5fae',
    'br-madrid': '#fbfaf5',
    'br-madrid-inner': '#c9ccd1',
    'br-ground': '#e2e0d6',
    'br-atlas-green': '#a9c68c',
    'br-atlas-pine': '#b6c98e',
    'br-atlas-mountain': '#c6b496',
    'br-atlas-upland': '#d3c49e',
    'br-atlas-meseta': '#e6d6a4',
    'br-atlas-steppe': '#e2d0a6',
    'br-atlas-huerta': '#bccf92',
    'br-atlas-arid': '#e8cfa4',
    'br-atlas-olive': '#cccc94',
    'br-atlas-dehesa': '#c4c98f',
    'br-atlas-scrub': '#c2c896',
    'br-sea': '#c5dbe5',
    'br-sea-line': '#a3c4d4',
    'br-land': '#e6dfcf',
    'br-shore': '#808a8c',
    'br-atlas-river': '#7fb0cf',
    'br-border': '#9a8f7c',
    'br-gold': '#a87d00',
    'br-gold-fill': '#fff4cf',
    'br-band': '#2c3a48',
    'br-on-band': '#f4f6f8',
    'br-ink': '#1f2a36',
    'br-muted': '#5d6873',
    'br-table': '#e7ebee',
    'br-panel': '#ffffff',
    'br-insolvent': '#9b2c1f',
    'br-dim': '#2a2722'
}

const toRgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))

describe('the palette', () => {
    it('declares every colour as a plain hex token', () => {
        for (const [name, value] of declaredTokens()) {
            if (name.startsWith('br-font') || name === 'br-radius') continue
            expect(value, name).toMatch(/^#[0-9a-f]{6}$/)
        }
    })

    it('is the contract’s colour tokens, token for token', () => {
        for (const [name, value] of Object.entries(SWATCH_ROW)) {
            expect(token(name), name).toBe(value)
        }
    })

    it('softens each atlas hex from its terrain’s token and its neighbours’, as the coast script wrote it', () => {
        for (const hex of IBERIAN_MAP.hexes) {
            const own = toRgb(token(`br-atlas-${HEX_TERRAIN[hex.id]}`))
            const around = IBERIAN_MAP.adjacentHexIds(hex.id).map((id) =>
                toRgb(token(`br-atlas-${HEX_TERRAIN[id]}`))
            )
            const expected = [0, 1, 2].map((channel) => {
                const mean =
                    around.length === 0
                        ? own[channel]
                        : around.reduce((sum, rgb) => sum + rgb[channel], 0) / around.length
                return Math.round(own[channel] * OWN_TERRAIN_SHARE + mean * (1 - OWN_TERRAIN_SHARE))
            })
            expect(toRgb(HEX_ATLAS_FILL[hex.id]), hex.id).toEqual(expected)
        }
    })

    it('draws each seat in the colour its token names', () => {
        expect(seat(Color.Orange).fill).toBe(token('br-seat-orange'))
        expect(seat(Color.Gray).fill).toBe(token('br-seat-gray'))
        expect(seat(Color.Pink).fill).toBe(token('br-seat-pink'))
        expect(seat(Color.Black).fill).toBe(token('br-seat-black'))
        expect(seat(Color.Green).fill).toBe(token('br-seat-green'))
    })

    it('names each seat’s own token in the colorizer’s background, border and text classes', () => {
        const colorizer = new IberianRailwaysGameColorizer()
        for (const color of IberianRailwaysRuntime.playerColors) {
            const fill = seat(color).fill
            expect(colorizer.getBgColor(color), color).toBe(`bg-[${fill}]`)
            expect(colorizer.getBorderColor(color), color).toBe(`border-[${fill}]`)
            expect(colorizer.getTextColor(color, true), color).toBe(`text-[${fill}]`)
        }
    })

    it('keeps every seat at least ΔE 30 from every colour drawn for no player, in both looks', () => {
        expect(closePairs(30, seats(), NON_PLAYER)).toEqual([])
    })

    it('keeps the seats at least ΔE 30 from one another', () => {
        const all = seats()
        for (const [index, a] of all.entries()) {
            for (const b of all.slice(index + 1)) {
                expect(colourDifference(a.value, b.value), `${a.name} ~ ${b.name}`).toBeGreaterThan(
                    30
                )
            }
        }
    })

    it('keeps gold at least ΔE 30 from the town bar, so a town never reads as selectable', () => {
        expect(colourDifference(token('br-gold'), token('br-town'))).toBeGreaterThan(30)
    })

    it('keeps the teal seat clear of the atlas river and Lisbon’s blue', () => {
        expect(colourDifference(token('br-seat-gray'), token('br-atlas-river'))).toBeGreaterThan(30)
        expect(colourDifference(token('br-seat-gray'), token('br-lisbon'))).toBeGreaterThan(30)
        expect(colourDifference(token('br-seat-gray'), token('br-river'))).toBeGreaterThan(30)
    })

    it('reads every text at least 4.5:1 on the fill it sits on', () => {
        const pairs: [string, string, string][] = [
            ['band', token('br-on-band'), token('br-band')],
            ['ink on panel', token('br-ink'), token('br-panel')],
            ['ink on table', token('br-ink'), token('br-table')],
            ['muted on panel', token('br-muted'), token('br-panel')],
            ['ink on hover', token('br-ink'), token('br-hover-tint')],
            ['chat time on hover', token('br-muted'), token('br-hover-tint')],
            ['limit figure on ink', token('br-on-ink'), token('br-ink')],
            ['ink on gold fill', token('br-ink'), token('br-gold-fill')],
            ['muted on a paid card', token('br-muted'), token('br-card-done')],
            ['ink on the ring tag', token('br-ink'), token('br-tag')],
            ['insolvent tag', token('br-on-ink'), token('br-insolvent')],
            ['out tag', token('br-chip-ink'), token('br-out')],
            ['control', token('br-on-control'), token('br-control')],
            ['name on the town bar', token('br-on-town'), token('br-town')],
            ['name on the minor city bar', token('br-on-city'), token('br-minor-city')],
            ['name on the major city bar', token('br-on-city'), token('br-major-city')],
            ['name on the Lisbon bar', token('br-on-city'), token('br-lisbon')],
            ['MADRID on the inner hex', token('br-madrid-name'), token('br-madrid-inner')],
            ...IberianRailwaysRuntime.playerColors.map((color): [string, string, string] => [
                `${color} chip`,
                seat(color).text,
                seat(color).fill
            ])
        ]
        const low = pairs
            .filter(([, text, fill]) => contrast(text, fill) < 4.5)
            .map(([name, text, fill]) => `${name} ${contrast(text, fill).toFixed(2)}`)
        expect(low).toEqual([])
    })

    // Greyed buttons are exempt from 4.5:1; they keep the floor for disabled controls.
    it('reads a greyed button at least 3:1, the floor for disabled controls', () => {
        expect(contrast(token('br-disabled'), token('br-disabled-fill'))).toBeGreaterThanOrEqual(3)
    })

    it('keeps one look in the site’s light and dark themes: no rule for the dark theme', () => {
        const rules = appCss.replace(/@custom-variant dark[^;]*;/, '')
        expect(rules).not.toMatch(/\.dark\b|prefers-color-scheme/)
        expect(Object.entries(components).filter(([, source]) => /\bdark:/.test(source))).toEqual(
            []
        )
    })

    it('names no raw colour and no computed colour in any component', () => {
        const raw = Object.entries(components).filter(([, source]) =>
            /#[0-9a-fA-F]{3,6}\b|color-mix\(|rgba?\(/.test(source)
        )
        expect(raw.map(([path]) => path)).toEqual([])
    })
})

describe('a viewer’s preferred colour', () => {
    // With any colour the platform offers switched on as the viewer's preference, the seats are
    // drawn in the colours the viewer sees, and none of them is a colour the board draws for no
    // player: the board's own kind colours included.
    it.each(Object.values(Color))(
        'shows no seat in a colour the board draws for no player with %s preferred',
        async (preferred) => {
            const session = await openSessionAsViewer(startTable(5), [preferred])
            const displayed = session.gameState.players.map((player) => ({
                name: player.playerId,
                value: session.colors.getPlayerUiColor(player.playerId)
            }))
            expect(closePairs(30, displayed, NON_PLAYER)).toEqual([])
            expect(new Set(displayed.map((colour) => colour.value)).size).toBe(5)
        }
    )

    it('draws the viewer in their preferred colour where the title deals it', async () => {
        const session = await openSessionAsViewer(startTable(4), [Color.Gray])
        expect(session.colors.getPlayerUiColor('dana')).toBe(token('br-seat-gray'))
    })
})
