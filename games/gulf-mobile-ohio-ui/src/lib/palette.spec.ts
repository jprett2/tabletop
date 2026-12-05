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
import { declaredTokens, token } from '$lib/testing/paletteSource.js'
import {
    disposeSessions,
    openSessionOn,
    startTable,
    useLargeBoard
} from '$lib/testing/sessionHarness.js'

useLargeBoard()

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
