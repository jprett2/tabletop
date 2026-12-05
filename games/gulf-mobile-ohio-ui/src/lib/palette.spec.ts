import { afterEach, describe, expect, it } from 'vitest'
import { Color } from '@tabletop/common'
import { RAILROAD_COLOURS } from '@tabletop/gulf-mobile-ohio'
import { GulfMobileOhioSeatPalette } from '$lib/definitions/seatPalette.js'
import {
    closePairs,
    colourDifference,
    contrast,
    type NamedColour
} from '$lib/testing/colourMetrics.js'
import { appCss, declaredTokens, token } from '$lib/testing/paletteSource.js'
import {
    disposeSessions,
    openSessionOn,
    startTable,
    useLargeBoard
} from '$lib/testing/sessionHarness.js'

useLargeBoard()

// Every component's source, to find a class that would change with the site's theme.
const components = import.meta.glob<string>('./components/**/*.svelte', {
    query: '?raw',
    eager: true,
    import: 'default'
})

// The approved sheet's swatch row: railroads (yellow drawn lemon), seats, board and interface.
const SWATCH_ROW: Readonly<Record<string, string>> = {
    'gmo-railroad-green': '#2e7d32',
    'gmo-railroad-yellow': '#f2e04a',
    'gmo-railroad-red': '#c62f2a',
    'gmo-railroad-blue': '#2f6db5',
    'gmo-railroad-black': '#1f1f1f',
    'gmo-railroad-purple': '#7b4fa6',
    'gmo-seat-orange': '#f47c20',
    'gmo-seat-gray': '#16a5a1',
    'gmo-seat-pink': '#e85fa8',
    'gmo-seat-brown': '#7a4a26',
    'gmo-seat-white': '#90c83c',
    'gmo-rural': '#efe6c8',
    'gmo-city': '#cfe0c6',
    'gmo-city-quiet': '#d3d3cf',
    'gmo-mountain': '#6f7378',
    'gmo-rural-square': '#f6f0db',
    'gmo-ground': '#e2dccb',
    'gmo-gold': '#a87d00',
    'gmo-gold-fill': '#fff4cf',
    'gmo-band': '#2c3a48',
    'gmo-ink': '#1f2a36',
    'gmo-muted': '#5d6873',
    'gmo-table': '#e7ebee'
}

// The fills a cube may stand on: a rural hex and its square, and a city with or without starts.
const CUBE_FILLS = ['gmo-rural', 'gmo-rural-square', 'gmo-city', 'gmo-city-quiet']

afterEach(() => disposeSessions())

const SEATS = [
    { color: Color.Orange, token: 'gmo-seat-orange' },
    { color: Color.Gray, token: 'gmo-seat-gray' },
    { color: Color.Pink, token: 'gmo-seat-pink' },
    { color: Color.Brown, token: 'gmo-seat-brown' },
    { color: Color.White, token: 'gmo-seat-white' }
] as const

function seatEntry(color: Color) {
    const entry = GulfMobileOhioSeatPalette[color]
    if (!entry) throw new Error(`No seat colour for ${color}`)
    return entry
}

const named = (...names: string[]): NamedColour[] =>
    names.map((name) => ({ name, value: token(name) }))

const railroadTokens = RAILROAD_COLOURS.map((colour) => `gmo-railroad-${colour}`)

// Every colour the table draws for no player: the railroad colours, the board's fills and marks,
// gold and its fill, the panels and the prompt band.
const NON_PLAYER: NamedColour[] = named(
    ...railroadTokens,
    'gmo-ground',
    'gmo-rural',
    'gmo-rural-square',
    'gmo-city',
    'gmo-city-quiet',
    'gmo-mountain',
    'gmo-tag',
    'gmo-tag-quiet',
    'gmo-disc',
    'gmo-gold',
    'gmo-gold-fill',
    'gmo-panel',
    'gmo-panel-quiet',
    'gmo-table',
    'gmo-band'
)

// Every two of the colours, each pair once.
function closeWithin(minimum: number, colours: readonly NamedColour[]): string[] {
    return colours.flatMap((colour, index) =>
        closePairs(minimum, [colour], colours.slice(index + 1))
    )
}

describe('the palette', () => {
    it('declares the railroad colours, the seats, the board and the interface as plain hex tokens', () => {
        const declared = declaredTokens()
        for (const name of [...railroadTokens, ...SEATS.map((seat) => seat.token)]) {
            expect(declared.get(name)).toMatch(/^#[0-9a-f]{6}$/)
        }
    })

    it('draws each seat as its token', () => {
        for (const seat of SEATS) {
            expect(seatEntry(seat.color).fill).toBe(token(seat.token))
        }
    })

    it('keeps every seat at least ΔE 30 from every colour drawn for no player', () => {
        const seats = SEATS.map((seat) => ({ name: seat.token, value: token(seat.token) }))
        expect(closePairs(30, seats, NON_PLAYER)).toEqual([])
    })

    it('draws yellow lemon, at least ΔE 30 from the selectable gold', () => {
        expect(colourDifference(token('gmo-railroad-yellow'), token('gmo-gold'))).toBeGreaterThan(
            30
        )
    })

    it('reads each seat’s initial on its chip at 4.5:1 or more', () => {
        for (const seat of SEATS) {
            const entry = seatEntry(seat.color)
            expect(contrast(entry.fill, entry.text)).toBeGreaterThanOrEqual(4.5)
        }
    })

    it('reads band text on every railroad colour and on the prompt band at 4.5:1 or more', () => {
        for (const colour of RAILROAD_COLOURS) {
            const text = colour === 'yellow' ? token('gmo-ink') : token('gmo-on-railroad-dark')
            expect(contrast(token(`gmo-railroad-${colour}`), text)).toBeGreaterThanOrEqual(4.5)
        }
        expect(contrast(token('gmo-band'), token('gmo-on-band'))).toBeGreaterThanOrEqual(4.5)
    })

    it('reads every word and figure on the map at 4.5:1 or more on what it sits on', () => {
        const pairs: [string, string][] = [
            ['gmo-city', 'gmo-city-name'],
            ['gmo-city-quiet', 'gmo-city-name'],
            ['gmo-tag', 'gmo-ink'],
            ['gmo-tag-quiet', 'gmo-tag-quiet-text'],
            ['gmo-disc', 'gmo-ink'],
            ['gmo-gold-fill', 'gmo-ink'],
            ['gmo-panel', 'gmo-ink'],
            ['gmo-panel', 'gmo-muted'],
            ['gmo-panel-quiet', 'gmo-ink'],
            ['gmo-panel-quiet', 'gmo-muted'],
            ['gmo-hover-tint', 'gmo-ink'],
            ['gmo-hover-tint', 'gmo-muted']
        ]
        for (const [fill, text] of pairs) {
            expect(contrast(token(fill), token(text)), `${text} on ${fill}`).toBeGreaterThanOrEqual(
                4.5
            )
        }
    })

    it('follows the approved sheet’s swatch row, colour for colour', () => {
        const declared = declaredTokens()
        const differing = Object.entries(SWATCH_ROW).filter(
            ([name, value]) => declared.get(name) !== value
        )
        expect(differing).toEqual([])
    })

    // A cube is drawn in its railroad's colour with an ink edge: where its colour is near the
    // fill's, the edge carries it.
    it('reads every railroad cube on every fill it may stand on: its colour ΔE 20 from the fill, or its ink edge at least 3:1 against both', () => {
        const lost = railroadTokens.flatMap((cube) =>
            CUBE_FILLS.flatMap((fill) => {
                const [cubeColour, fillColour] = [token(cube), token(fill)]
                if (colourDifference(cubeColour, fillColour) >= 20) return []
                const edged =
                    contrast(token('gmo-ink'), fillColour) >= 3 &&
                    contrast(token('gmo-ink'), cubeColour) >= 3
                return edged ? [] : [`${cube} on ${fill}`]
            })
        )
        expect(lost).toEqual([])
    })

    // The site's dark theme changes the page round the table, not the table: like a printed board
    // it keeps one look, so every figure here holds in both.
    it('keeps one look in the site’s light and dark themes: no rule for the dark theme, every colour a token of the title root', () => {
        const rules = appCss.replace(/@custom-variant dark[^;]*;/, '')
        expect(rules).not.toMatch(/\.dark\b|prefers-color-scheme/)
        expect(Object.entries(components).filter(([, source]) => /\bdark:/.test(source))).toEqual(
            []
        )
        expect(declaredTokens().size).toBeGreaterThan(40)
    })

    it('greys a control the turn may not take at 3:1 or more, as inactive controls are allowed', () => {
        expect(contrast(token('gmo-disabled-fill'), token('gmo-disabled'))).toBeGreaterThanOrEqual(
            3
        )
    })

    it('keeps the seats apart with a viewer’s preferred colour switched on', async () => {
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
        const drawnSeats = seats.map((playerId) => ({
            name: playerId,
            value: session.colors.getPlayerUiColor(playerId)
        }))
        expect(closePairs(30, drawnSeats, NON_PLAYER)).toEqual([])
        expect(closeWithin(30, drawnSeats)).toEqual([])
    })

    it('draws the seats the same with the colour-blind palette asked for', async () => {
        const session = await openSessionOn(startTable(5))
        const seats = session.gameState.players.map((player) => player.playerId)
        const drawn = () => seats.map((playerId) => session.colors.getPlayerUiColor(playerId))
        const before = drawn()
        session.colors.setPreferencePreview({
            preferredColorsEnabled: false,
            colorBlindPalette: true
        })
        expect(session.colors.colorBlind).toBe(true)
        expect(drawn()).toEqual(before)
    })
})
