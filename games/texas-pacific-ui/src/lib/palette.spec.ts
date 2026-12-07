import { afterEach, describe, expect, it } from 'vitest'
import { Color } from '@tabletop/common'
import { RAILROAD_IDS, TexasPacificRuntime } from '@tabletop/texas-pacific'
import { TexasPacificUiRuntime } from '$lib/definitions/runtime.js'
import { closePairs, type NamedColour } from '$lib/testing/colourMetrics.js'
import { declaredTokens } from '$lib/testing/paletteSource.js'
import { disposeSessions, openSessionOn, startTable } from '$lib/testing/sessionHarness.js'
import { contrastRatio } from '$lib/testing/contrast.js'
import { TexasPacificSeatPalette } from '$lib/definitions/seatPalette.js'
import { colourDifference } from '$lib/testing/colourMetrics.js'

const sources = import.meta.glob<string>(['./**/*.svelte', './utils/*.ts'], {
    query: '?raw',
    import: 'default',
    eager: true
})

/** The smallest CIE76 difference two colours a player must tell apart may have. */
const MinColourDifference = 30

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

// Text inks: type on a panel, a band or a tag, never a fill, marker or outline a seat could be
// read as. A disabled control's text is one of them.
const TEXT_INKS = ['tp-ink', 'tp-muted', 'tp-disabled']

function isInk(name: string): boolean {
    return TEXT_INKS.includes(name) || name.startsWith('tp-on-')
}

// Every colour the table draws that belongs to no player, read from the declared palette.
const nonPlayerMarks: NamedColour[] = colourTokens
    .filter(([name]) => !isInk(name))
    .map(([name, value]) => ({ name, value }))

// The platform picks a viewer's preferred colour from the title's seat colours, so these are
// every colour a seat can be drawn in.
const seatColours: NamedColour[] = TexasPacificRuntime.playerColors.map((color) => ({
    name: `seat ${color}`,
    value: TexasPacificUiRuntime.colorizer.getUiColor(color)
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

    it('no component names a raw colour', () => {
        expect(Object.keys(sources).length).toBeGreaterThan(0)
        const offending = Object.entries(sources).flatMap(([path, source]) =>
            rawColours(source).map((found) => `${path}: ${found}`)
        )
        expect(offending).toEqual([])
    })

    it('every token a component names is declared', () => {
        const unknown = Object.entries(sources).flatMap(([path, source]) =>
            [...source.matchAll(/--(tp-[a-z-]+)/g)]
                .filter(([, name]) => !tokens.has(name) && !name.endsWith('-'))
                .map(([found]) => `${path}: ${found}`)
        )
        expect(unknown).toEqual([])
    })

    it('declares a token for each railroad, its start city and its rim', () => {
        for (const id of RAILROAD_IDS.map((railroadId) => railroadId.toLowerCase())) {
            expect(tokens.has(`tp-railroad-${id}`)).toBe(true)
            if (id !== 'tp') {
                expect(tokens.has(`tp-start-${id}`)).toBe(true)
                expect(tokens.has(`tp-start-edge-${id}`)).toBe(true)
            }
        }
    })

    it('declares every token as a colour but the figures’ font stack and the corner radius', () => {
        expect(
            [...tokens].filter(([, value]) => !value.startsWith('#')).map(([name]) => name)
        ).toEqual(['tp-font-figures', 'tp-radius'])
    })

    it('draws the railroads as redrawn for the seats: GHH red, KATY blue, MP mid green, SP lemon and the T&P black', () => {
        expect(token('tp-railroad-ghh')).toBe('#bb2d33')
        expect(token('tp-railroad-katy')).toBe('#2f6db5')
        expect(token('tp-railroad-mp')).toBe('#2c8040')
        expect(token('tp-railroad-sp')).toBe('#f2e14c')
        expect(token('tp-railroad-tp')).toBe('#1d1d1d')
        expect(token('tp-gold')).toBe('#a87d00')
    })

    it('holds AA 4.5:1 for the text on each band, card band, tag and panel', () => {
        const pairs: [string, string][] = [
            ['tp-on-railroad', 'tp-railroad-ghh'],
            ['tp-on-railroad', 'tp-railroad-katy'],
            ['tp-on-railroad', 'tp-railroad-mp'],
            ['tp-on-sp', 'tp-railroad-sp'],
            ['tp-on-railroad', 'tp-railroad-tp'],
            ['tp-on-band', 'tp-band'],
            ['tp-on-tag', 'tp-tag'],
            ['tp-ink', 'tp-panel'],
            ['tp-ink', 'tp-table'],
            ['tp-muted', 'tp-panel'],
            ['tp-muted', 'tp-table'],
            ['tp-ink', 'tp-event-fill'],
            ['tp-ink', 'tp-gold-fill'],
            ['tp-ink', 'tp-name-tag'],
            ['tp-ink', 'tp-disabled-fill'],
            ['tp-ink', 'tp-plain'],
            ['tp-ink', 'tp-city'],
            ['tp-ink', 'tp-start-ghh'],
            ['tp-ink', 'tp-start-katy'],
            ['tp-ink', 'tp-start-mp'],
            ['tp-ink', 'tp-start-sp'],
            ['tp-ink', 'tp-hover-tint'],
            ['tp-muted', 'tp-event-fill'],
            ['tp-muted', 'tp-past-fill'],
            ['tp-on-band', 'tp-ink'],
            ['tp-gulf-ink', 'tp-water'],
            ['tp-gulf-ink', 'tp-ground'],
            ['tp-cert-seal', 'tp-cert-paper'],
            ['tp-engrave-ghh', 'tp-cert-paper'],
            ['tp-engrave-katy', 'tp-cert-paper'],
            ['tp-engrave-mp', 'tp-cert-paper'],
            ['tp-engrave-sp', 'tp-cert-paper'],
            ['tp-engrave-tp', 'tp-cert-paper']
        ]
        const poor = pairs
            .map(([text, fill]) => ({ text, fill, ratio: contrastRatio(token(text), token(fill)) }))
            .filter((pair) => pair.ratio < 4.5)
        expect(poor).toEqual([])
    })

    it('holds AA 4.5:1 for the initial on each seat’s chip', () => {
        const poor = Object.entries(TexasPacificSeatPalette)
            .map(([color, seat]) => ({ color, ratio: contrastRatio(seat.text, seat.fill) }))
            .filter((seat) => seat.ratio < 4.5)
        expect(poor).toEqual([])
    })

    // Gold means selectable, so nothing else drawn may read as it: the coins are drawn lighter.
    it('keeps the coins at least ΔE 30 from the selectable gold', () => {
        expect(colourDifference(token('tp-coin'), token('tp-gold'))).toBeGreaterThanOrEqual(
            MinColourDifference
        )
    })

    // An inactive control is exempt from AA (WCAG); its greyed text is still kept above 3:1.
    it('keeps a disabled control’s text above 3:1, an inactive control being exempt from 4.5:1', () => {
        expect(contrastRatio(token('tp-disabled'), token('tp-disabled-fill'))).toBeGreaterThan(3)
    })

    it('draws the six seat colours apart from every non-player mark and one another', () => {
        expect(TexasPacificRuntime.playerColors).toEqual([
            Color.Orange,
            Color.Pink,
            Color.Brown,
            Color.Gray,
            Color.White,
            Color.Purple
        ])
        expect(nonPlayerMarks.map((mark) => mark.name)).toEqual(
            expect.arrayContaining(['tp-railroad-ghh', 'tp-gold', 'tp-coin', 'tp-shore', 'tp-dim'])
        )
        expect(closePairs(MinColourDifference, seatColours, nonPlayerMarks)).toEqual([])
        expect(closePairs(MinColourDifference, seatColours)).toEqual([])
    })

    it('keeps them apart with a viewer’s preferred colour switched on', async () => {
        // The harness signs in one user; the first seat is theirs.
        const table = startTable(6)
        const players = table.game.players.map((player, index) =>
            index === 0 ? { ...player, userId: 'harness-user' } : player
        )
        const session = await openSessionOn({ ...table, game: { ...table.game, players } })
        const seats = session.gameState.players.map((player) => player.playerId)
        session.colors.setPreferencePreview({
            preferredColorsEnabled: true,
            colorBlindPalette: false
        })
        const drawn = seats.map((playerId) => ({
            name: playerId,
            value: session.colors.getPlayerUiColor(playerId)
        }))
        expect(closePairs(MinColourDifference, drawn, nonPlayerMarks)).toEqual([])
        expect(closePairs(MinColourDifference, drawn)).toEqual([])
    })

    it('keeps the seat palette, and so keeps it apart, with the colour-blind palette switched on', async () => {
        const session = await openSessionOn(startTable(6))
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
        expect(closePairs(MinColourDifference, before, nonPlayerMarks)).toEqual([])
    })
})
