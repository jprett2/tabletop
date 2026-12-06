import { afterEach, describe, expect, it } from 'vitest'
import { Color } from '@tabletop/common'
import { BalkanRailwaysRuntime } from '@tabletop/balkan-railways'
import { BalkanRailwaysGameColorizer } from '$lib/definitions/colorizer.js'
import { BalkanRailwaysSeatPalette } from '$lib/definitions/seatPalette.js'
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
    const entry = BalkanRailwaysSeatPalette[color]
    if (!entry) throw new Error(`No seat colour for ${color}`)
    return entry
}

const named = (...names: string[]): NamedColour[] =>
    names.map((name) => ({ name, value: token(name) }))

const KIND_FILLS = [
    'br-plain',
    'br-hills',
    'br-mountain',
    'br-trieste',
    'br-town',
    'br-minor-city',
    'br-major-city',
    'br-major-capital',
    'br-approach',
    'br-istanbul'
]

const MARK_INKS = [
    'br-town-mark',
    'br-minor-city-mark',
    'br-major-city-mark',
    'br-major-capital-mark',
    'br-approach-mark'
]

// Every colour the board draws for no player, in either look: the kind fills and marks, the
// hatch, the ring, tag and link inks, gold, the dim, and both grounds.
const NON_PLAYER: NamedColour[] = named(
    ...KIND_FILLS,
    ...MARK_INKS,
    'br-hex-edge',
    'br-dim',
    'br-istanbul-hatch',
    'br-istanbul-halo',
    'br-hills-mark',
    'br-peak',
    'br-mark-disc',
    'br-on-trieste',
    'br-ink',
    'br-on-ink',
    'br-gold',
    'br-gold-fill',
    'br-ground',
    'br-sea',
    'br-sea-line',
    'br-land',
    'br-coast',
    'br-sea-name'
)

const seats = (): NamedColour[] =>
    BalkanRailwaysRuntime.playerColors.map((color) => ({ name: color, value: seat(color).fill }))

// The approved design's swatch row: seats, hex kinds, both grounds and the interface.
const SWATCH_ROW: Readonly<Record<string, string>> = {
    'br-seat-orange': '#f07a1a',
    'br-seat-green': '#2b7f35',
    'br-seat-pink': '#e2479d',
    'br-seat-brown': '#7a4622',
    'br-seat-gray': '#14a3a0',
    'br-plain': '#ece3c4',
    'br-hills': '#d9c792',
    'br-mountain': '#b5aa98',
    'br-trieste': '#2a2a2a',
    'br-town': '#f1d35a',
    'br-minor-city': '#b99ad8',
    'br-major-city': '#e47d70',
    'br-major-capital': '#6e9fda',
    'br-approach': '#ffffff',
    'br-istanbul': '#9aa0a6',
    'br-ground': '#e3e0d7',
    'br-sea': '#b9d4e2',
    'br-sea-line': '#9db9c9',
    'br-land': '#e6dfc9',
    'br-coast': '#5b6f7a',
    'br-gold': '#a87d00',
    'br-gold-fill': '#fff4cf',
    'br-band': '#2c3a48',
    'br-ink': '#1f2a36',
    'br-muted': '#5d6873',
    'br-table': '#e7ebee',
    'br-dim': '#2a2722'
}

// The motion's source, whose greying passes between two of the title's tokens.
const animatorSource = import.meta.glob<string>('./animators/tableAnimator.ts', {
    query: '?raw',
    eager: true,
    import: 'default'
})

describe('the palette', () => {
    it('declares every colour as a plain hex token', () => {
        for (const [name, value] of declaredTokens()) {
            if (name.startsWith('br-font') || name === 'br-radius') continue
            expect(value, name).toMatch(/^#[0-9a-f]{6}$/)
        }
    })

    it('is the approved swatch row, token for token', () => {
        for (const [name, value] of Object.entries(SWATCH_ROW)) {
            expect(token(name), name).toBe(value)
        }
    })

    it('greys a piece in motion only between two declared tokens, ending on the greyed card’s own', () => {
        const source = Object.values(animatorSource).join('\n')
        const passes = [...source.matchAll(/between\('--([a-z-]+)', '--([a-z-]+)'/g)]
        expect(passes.length).toBeGreaterThan(0)
        const declared = declaredTokens()
        for (const [, from, to] of passes) {
            // A player card's edge starts from its seat's colour, set on the card as `--seat`.
            if (from !== 'seat') expect(declared.has(from ?? ''), from).toBe(true)
            expect(declared.has(to ?? ''), to).toBe(true)
        }
    })

    it('draws each seat in the colour its token names', () => {
        expect(seat(Color.Orange).fill).toBe(token('br-seat-orange'))
        expect(seat(Color.Green).fill).toBe(token('br-seat-green'))
        expect(seat(Color.Pink).fill).toBe(token('br-seat-pink'))
        expect(seat(Color.Brown).fill).toBe(token('br-seat-brown'))
        expect(seat(Color.Gray).fill).toBe(token('br-seat-gray'))
    })

    it('names each seat’s own token in the colorizer’s background, border and text classes', () => {
        const colorizer = new BalkanRailwaysGameColorizer()
        for (const color of BalkanRailwaysRuntime.playerColors) {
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

    it('keeps gold at least ΔE 30 from the Town fill, so a Town never reads as selectable', () => {
        expect(colourDifference(token('br-gold'), token('br-town'))).toBeGreaterThan(30)
    })

    it('reads every text at least 4.5:1 on the fill it sits on', () => {
        const pairs: [string, string, string][] = [
            ['band', token('br-on-band'), token('br-band')],
            ['ink on panel', token('br-ink'), token('br-panel')],
            ['ink on table', token('br-ink'), token('br-table')],
            ['muted on panel', token('br-muted'), token('br-panel')],
            ['ink on hover', token('br-ink'), token('br-hover-tint')],
            ['chat time on hover', token('br-muted'), token('br-hover-tint')],
            ['flyer figure', token('br-ink'), token('br-panel')],
            ['limit figure on the marker', token('br-on-ink'), token('br-ink')],
            ['ink on gold fill', token('br-ink'), token('br-gold-fill')],
            ['muted on a greyed card', token('br-muted'), token('br-disabled-fill')],
            ['ink on the history’s claim line', token('br-ink'), token('br-note')],
            ['ring tag', token('br-on-ink'), token('br-ink')],
            ['control', token('br-on-control'), token('br-control')],
            ['name on Town', token('br-ink'), token('br-town')],
            ['name on Minor City', token('br-ink'), token('br-minor-city')],
            ['name on Major City', token('br-ink'), token('br-major-city')],
            ['name on Major Capital', token('br-ink'), token('br-major-capital')],
            ['name on Trieste', token('br-on-trieste'), token('br-trieste')],
            ['name on inner Istanbul', token('br-ink'), token('br-istanbul')],
            ['hills mark', token('br-hills-mark'), token('br-hills')],
            ['sea name', token('br-sea-name'), token('br-sea')],
            ...MARK_INKS.map((name): [string, string, string] => [
                name,
                token(name),
                token('br-mark-disc')
            ]),
            ...BalkanRailwaysRuntime.playerColors.map((color): [string, string, string] => [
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
