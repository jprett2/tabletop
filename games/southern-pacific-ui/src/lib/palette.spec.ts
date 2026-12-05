import { afterEach, describe, expect, it } from 'vitest'
import { Color } from '@tabletop/common'
import { RAILROAD_ORDER, SpRuntime, railroadDefinition } from '@tabletop/southern-pacific'
import { SpUiRuntime } from '$lib/definitions/runtime.js'
import { SpSeatPalette } from '$lib/definitions/seatPalette.js'
import { closePairs, contrastRatio, type NamedColour } from '$lib/testing/colourMetrics.js'
import { declaredTokens } from '$lib/testing/paletteSource.js'
import gameTable from '$lib/components/GameTable.svelte?raw'
import { disposeSessions, openSessionOn, startTable } from '$lib/testing/sessionHarness.js'
import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'

const sources = import.meta.glob<string>(['./**/*.svelte', './utils/*.ts', './model/*.ts'], {
    query: '?raw',
    import: 'default',
    eager: true
})

/** The smallest CIE76 difference two colours a player must tell apart may have. */
const MinColourDifference = 30

/** The smallest WCAG contrast text may have on its fill. */
const MinTextContrast = 4.5

const ColourUtilities =
    'bg|text|border(?:-[trblxyse])?|ring|outline|divide|from|via|to|fill|stroke|decoration|shadow|accent|caret|placeholder'
const PaletteHues =
    'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'
const NamedColours =
    'white|black|red|green|blue|yellow|orange|purple|pink|brown|gr[ae]y|silver|gold|navy|teal|maroon|olive|lime|aqua|fuchsia|cyan|magenta'

const RawColourPatterns: Record<string, RegExp> = {
    'hex literal':
        /(?<!url\(|href=["']|&)#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g,
    'colour function': /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/g,
    'named colour': new RegExp(
        `(?:fill|stroke|stop-color|flood-color|color|background(?:-color)?|border(?:-[a-z]+)?-color)\\s*[:=]\\s*["']?(?:${NamedColours})(?![\\w-])`,
        'g'
    ),
    'palette class': new RegExp(
        `(?<![\\w-])(?:[a-z-]+:)*(?:${ColourUtilities})-(?:(?:${PaletteHues})-\\d{2,3}|white|black)(?:\\/\\d+)?(?![\\w-])`,
        'g'
    ),
    'arbitrary colour class': new RegExp(
        `(?<![\\w-])(?:[a-z-]+:)*(?:${ColourUtilities})-\\[(?:#|rgb|hsl|oklch|color)[^\\]]*\\]`,
        'g'
    )
}

function rawColours(source: string): string[] {
    return Object.entries(RawColourPatterns).flatMap(([kind, pattern]) =>
        [...source.matchAll(pattern)].map((match) => `${kind}: ${match[0]}`)
    )
}

const tokens = declaredTokens()

const colourTokens = [...tokens].filter(([, value]) => value.startsWith('#'))

function token(name: string): string {
    const value = tokens.get(name)
    if (value === undefined) {
        throw new Error(`--${name} is not declared`)
    }
    return value
}

// A style's `var(--sp-…)` read back to the colour it names.
function tokenValue(reference: string): string {
    const name = /^var\(--(sp-[a-z0-9-]+)\)$/.exec(reference)?.[1]
    if (!name) {
        throw new Error(`${reference} names no palette token`)
    }
    return token(name)
}

const railroadColours: NamedColour[] = RAILROAD_ORDER.map((railroadId) => ({
    name: railroadDefinition(railroadId).shortName,
    value: tokenValue(RAILROAD_STYLE[railroadId].fill)
}))

// Text inks: type on a panel, band, disc or tag, never a fill or mark a seat could be read as.
function isInk(name: string): boolean {
    return name === 'sp-ink' || name === 'sp-muted' || name.startsWith('sp-on-')
}

// Every colour the table draws that belongs to no player: the railroads, gold, the map's land,
// water, coast, links, boxes, cities and discs, the dim layer, and the panels, lines and greys.
const nonPlayerMarks: NamedColour[] = colourTokens
    .filter(([name]) => !isInk(name))
    .map(([name, value]) => ({ name, value }))

// The platform picks a viewer's preferred colour from the title's seat colours, so these are
// every colour a seat can be drawn in.
const seatColours: NamedColour[] = SpRuntime.playerColors.map((color) => ({
    name: `seat ${color}`,
    value: SpUiRuntime.colorizer.getUiColor(color)
}))

afterEach(() => disposeSessions())

describe('palette', () => {
    it('finds a raw colour wherever a component could write one', () => {
        const samples = [
            'fill="#c8372d"',
            "style:color={'#fff'}",
            'stroke: rgb(1 2 3)',
            'stroke="white"',
            'class="bg-red-500"',
            'class="hover:text-white"',
            'class="text-[#ad9c80]"'
        ]
        expect(samples.filter((sample) => rawColours(sample).length === 0)).toEqual([])
    })

    it('takes no token, id reference or entity for a raw colour', () => {
        const source = '&#215; fill="url(#coast)" href="#coast" fill="var(--sp-gold)"'
        expect(rawColours(source)).toEqual([])
    })

    it('no component names a raw colour', () => {
        expect(Object.keys(sources).length).toBeGreaterThan(0)
        const offending = Object.entries(sources).flatMap(([path, source]) =>
            rawColours(source).map((found) => `${path}: ${found}`)
        )
        expect(offending).toEqual([])
    })

    it('every token a component names is declared', () => {
        const unknown = Object.entries(sources).flatMap(([path, source]) =>
            [...source.matchAll(/--(sp-[a-z0-9-]+)/g)]
                .filter(([, name]) => !tokens.has(name))
                .map(([found]) => `${path}: ${found}`)
        )
        expect(unknown).toEqual([])
    })

    it('declares every token as a colour but the two font stacks', () => {
        expect(
            [...tokens].filter(([, value]) => !value.startsWith('#')).map(([name]) => name)
        ).toEqual(['sp-font-ui', 'sp-font-map'])
    })

    it('draws the six railroads in their colours, in Railroad Order', () => {
        expect(railroadColours.map((colour) => `${colour.name} ${colour.value}`)).toEqual([
            'SP #5b3f8f',
            'T&P #262626',
            'MP #1f2d5a',
            'MKT #1d7f6e',
            'SLSF #c8232b',
            'GH&H #e8681c'
        ])
        // The SP's purple and the MP's navy are the closest pair, about 27 apart.
        expect(closePairs(25, railroadColours)).toEqual([])
    })

    it('keeps the selectable gold apart from every railroad', () => {
        const gold = [{ name: 'gold', value: token('sp-gold') }]
        expect(closePairs(MinColourDifference, gold, railroadColours)).toEqual([])
    })

    it('draws the five seat colours: pink, grey as sky, yellow as lemon, brown, white as lime', () => {
        expect(SpRuntime.playerColors).toEqual([
            Color.Pink,
            Color.Gray,
            Color.Yellow,
            Color.Brown,
            Color.White
        ])
        expect(seatColours.map((colour) => colour.value)).toEqual([
            '#cc3385',
            '#3fa7e0',
            '#f2d634',
            '#8a5a2b',
            '#a6d13a'
        ])
    })

    it('compares the seats with every declared colour but the text inks', () => {
        const compared = nonPlayerMarks.map((mark) => mark.name)
        expect(compared).toEqual(
            expect.arrayContaining([
                'sp-gold',
                'sp-rr-sp',
                'sp-rr-ghh',
                'sp-land',
                'sp-water',
                'sp-water-line',
                'sp-coast',
                'sp-free-link',
                'sp-box-edge',
                'sp-disc',
                'sp-dim'
            ])
        )
        expect(compared).not.toEqual(expect.arrayContaining(['sp-ink']))
        expect(compared).toHaveLength(colourTokens.length - 8)
    })

    it('draws the seat colours apart from every non-player mark and one another', () => {
        expect(closePairs(MinColourDifference, seatColours, nonPlayerMarks)).toEqual([])
        expect(closePairs(MinColourDifference, seatColours)).toEqual([])
    })

    it('keeps them apart with a viewer’s preferred colour switched on', async () => {
        // The harness signs in one user; the first seat is theirs.
        const table = startTable(5)
        const players = table.game.players.map((player, index) =>
            index === 0 ? { ...player, userId: 'harness-user' } : player
        )
        const session = await openSessionOn({ ...table, game: { ...table.game, players } })
        const seats = session.gameState.players.map((player) => player.playerId)
        const assigned = seats.map((playerId) => session.colors.getPlayerColor(playerId))
        session.colors.setPreferencePreview({
            preferredColorsEnabled: true,
            colorBlindPalette: false
        })
        const preferred = seats.map((playerId) => session.colors.getPlayerColor(playerId))
        expect(preferred).not.toEqual(assigned)
        const drawn = seats.map((playerId) => ({
            name: playerId,
            value: session.colors.getPlayerUiColor(playerId)
        }))
        expect(closePairs(MinColourDifference, drawn, nonPlayerMarks)).toEqual([])
        expect(closePairs(MinColourDifference, drawn)).toEqual([])
    })

    it('keeps the seat palette, and so keeps it apart, with the colour-blind palette switched on', async () => {
        const session = await openSessionOn(startTable(5))
        const seats = session.gameState.players.map((player) => player.playerId)
        const drawn = () =>
            seats.map((playerId) => ({
                name: playerId,
                value: session.colors.getPlayerUiColor(playerId)
            }))
        const before = drawn()
        session.colors.setPreferencePreview({
            preferredColorsEnabled: false,
            colorBlindPalette: true
        })
        expect(drawn()).toEqual(before)
    })

    it('reads each band’s text at the contrast the approved palette gives, every one AA', () => {
        const bands = [
            ...RAILROAD_ORDER.map((railroadId) => ({
                name: railroadDefinition(railroadId).shortName,
                ratio: contrastRatio(
                    tokenValue(RAILROAD_STYLE[railroadId].text),
                    tokenValue(RAILROAD_STYLE[railroadId].fill)
                )
            })),
            {
                name: 'prompt band',
                ratio: contrastRatio(token('sp-on-prompt'), token('sp-prompt'))
            }
        ]
        expect(bands.map(({ name, ratio }) => `${name} ${ratio.toFixed(1)}`)).toEqual([
            'SP 8.2',
            'T&P 15.1',
            'MP 13.3',
            'MKT 4.9',
            'SLSF 5.6',
            'GH&H 5.3',
            'prompt band 10.7'
        ])
        // The MP's band text is white, not gold: gold marks only what may be chosen.
        expect(RAILROAD_STYLE.MP.text).toBe('var(--sp-on-rr-light)')
        expect(RAILROAD_STYLE.GHH.text).toBe('var(--sp-on-rr-dark)')
    })

    it('passes the chat its ink, a muted time and a light hover tint, each readable (AA)', () => {
        const chat = /<GameChat([^>]*)\/>/.exec(gameTable)?.[1] ?? ''
        const prop = (name: string) => {
            const value = new RegExp(`${name}="[^"]*var\\(--(sp-[a-z-]+)\\)`).exec(chat)?.[1]
            if (!value) throw new Error(`GameChat gets no ${name} token`)
            return token(value)
        }
        const panel = prop('bgColor')
        const hover = prop('messageHoverColor')
        const pairs: [string, string, string][] = [
            ['message on the panel', prop('messageTextColor'), panel],
            ['message on the hover tint', prop('messageTextColor'), hover],
            ['composer on its field', prop('composerTextColor'), prop('inputBgColor')],
            ['time on the panel', prop('timeColor'), panel],
            ['time on the hover tint', prop('timeColor'), hover]
        ]
        const low = pairs
            .map(([name, text, fill]) => ({ name, ratio: contrastRatio(text, fill) }))
            .filter((pair) => pair.ratio < MinTextContrast)
        expect(low).toEqual([])
    })

    it('gives every band, disc, tag, seat initial and label text at least AA contrast on its fill', () => {
        const pairs: [string, string, string][] = [
            ...RAILROAD_ORDER.map((railroadId): [string, string, string] => [
                railroadDefinition(railroadId).shortName,
                tokenValue(RAILROAD_STYLE[railroadId].text),
                tokenValue(RAILROAD_STYLE[railroadId].fill)
            ]),
            ['prompt band', token('sp-on-prompt'), token('sp-prompt')],
            ['value disc', token('sp-on-disc'), token('sp-disc')],
            ['ring tag', token('sp-on-tag'), token('sp-tag')],
            ['city name', token('sp-on-map'), token('sp-land')],
            ['ink on table', token('sp-ink'), token('sp-table')],
            ['ink on panel', token('sp-ink'), token('sp-panel')],
            ['muted on panel', token('sp-muted'), token('sp-panel')],
            // Inactive controls are exempt from AA; their muted label still passes on its grey.
            ['muted on an inactive control', token('sp-muted'), token('sp-button-off')],
            ...Object.entries(SpSeatPalette).map(([color, set]): [string, string, string] => [
                `seat ${color}`,
                set?.text ?? '',
                set?.fill ?? ''
            ])
        ]
        const low = pairs
            .map(([name, text, fill]) => ({ name, ratio: contrastRatio(text, fill) }))
            .filter((pair) => pair.ratio < MinTextContrast)
        expect(low).toEqual([])
    })
})
