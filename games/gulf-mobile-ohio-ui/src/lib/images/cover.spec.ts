import { describe, expect, it } from 'vitest'
import { RAILROAD_COLOURS } from '@tabletop/gulf-mobile-ohio'
import { token } from '$lib/testing/paletteSource.js'
import cover from './cover.svg?raw'

// After Colorado Midland's cover spec. The catalogue shows the cover at 80 px on a game card and
// at 200 px on the title's page; a word reads from 8 px.
const CARD_PX = 80
const TITLE_PAGE_PX = 200
const TILE = 400
const LEGIBLE_PX = 8
// The widest a system face sets a letter, in ems, for a line given no fitted length.
const WIDEST_EM = 0.75

type Line = { text: string; size: number; length: number | undefined }

function texts(): Line[] {
    return [...cover.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].map(([, attributes, text]) => ({
        text: text.trim().replace(/&amp;/g, '&'),
        size: Number(/font-size="([\d.]+)"/.exec(attributes)?.[1]),
        length: Number(/textLength="([\d.]+)"/.exec(attributes)?.[1]) || undefined
    }))
}

describe('the cover', () => {
    it('is a 400 × 400 tile drawn in code: no embedded or linked image, no script, no data URI', () => {
        expect(cover).toMatch(/<svg[^>]*viewBox="0 0 400 400"/)
        expect(cover).not.toMatch(
            /<image|<use|href=|data:|<script|foreignObject|url\(|@import|<style/i
        )
    })

    it('draws pines, low country, a strip of the board’s hexes and a rail line', () => {
        const pines = cover.match(/<path d="M[\d.]+ [\d.]+ L[\d.]+ [\d.]+ L[\d.]+ [\d.]+Z"/g) ?? []
        expect(pines.length).toBeGreaterThanOrEqual(4)
        expect((cover.match(/<path d="M0 [^"]*C[^"]*Z"/g) ?? []).length).toBeGreaterThanOrEqual(2)
        expect((cover.match(/<polygon\b/g) ?? []).length).toBeGreaterThanOrEqual(12)
        for (const fill of ['gmo-rural', 'gmo-city', 'gmo-city-quiet', 'gmo-mountain']) {
            expect(cover, fill).toContain(`fill="${token(fill)}"`)
        }
        expect(cover).toMatch(/stroke-dasharray/)
    })

    it('sets a cube on the line in each of the six railroad colours', () => {
        for (const colour of RAILROAD_COLOURS) {
            expect(cover, colour).toMatch(
                new RegExp(`<rect[^>]*fill="${token(`gmo-railroad-${colour}`)}"`)
            )
        }
    })

    it('names the game and its designer, and nothing else', () => {
        expect(texts().map((line) => line.text)).toEqual(['Gulf, Mobile', '& Ohio', 'JOHN BOHRER'])
    })

    it('reads the title at the catalogue card’s 80 px and the designer at the title page’s 200 px', () => {
        const lines = texts()
        const designer = lines.at(-1)
        for (const title of lines.slice(0, -1)) {
            expect(title.size * (CARD_PX / TILE), title.text).toBeGreaterThanOrEqual(LEGIBLE_PX)
        }
        expect((designer?.size ?? 0) * (TITLE_PAGE_PX / TILE)).toBeGreaterThanOrEqual(LEGIBLE_PX)
    })

    it('fits every line inside its band in any system face', () => {
        const band = /<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"[^>]*fill-opacity/.exec(cover)
        expect(band).not.toBeNull()
        const room = Number(band?.[2]) - 12
        for (const line of texts()) {
            const width = line.length ?? [...line.text].length * WIDEST_EM * line.size
            expect(width, line.text).toBeLessThan(room)
        }
    })
})
