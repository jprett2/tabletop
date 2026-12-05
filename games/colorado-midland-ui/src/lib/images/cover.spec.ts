import { describe, expect, it } from 'vitest'
import { RAILROAD_IDS } from '@tabletop/colorado-midland'
import { token } from '$lib/testing/paletteSource.js'
import { LEGIBLE_NAME_PX } from '$lib/utils/hexLayout.js'
import cover from './cover.svg?raw'

// The catalogue shows the cover at 80 px on a game card and at 200 px on the title's page.
const CARD_PX = 80
const TITLE_PAGE_PX = 200
const TILE = 400

function texts(): { text: string; size: number; length: number | undefined }[] {
    return [...cover.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].map(([, attributes, text]) => ({
        text: text.trim(),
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

    it('draws flat mountains, a strip of the board’s hexes, a rail line and a cube in each railroad’s colour', () => {
        expect((cover.match(/<path\b/g) ?? []).length).toBeGreaterThanOrEqual(4)
        expect((cover.match(/<polygon\b/g) ?? []).length).toBeGreaterThanOrEqual(12)
        expect(cover).toMatch(/stroke-dasharray/)
        for (const railroadId of RAILROAD_IDS) {
            const colour = token(`cm-railroad-${railroadId.replace('railroad.', '')}`)
            expect(cover, railroadId).toMatch(new RegExp(`<rect[^>]*fill="${colour}"`))
        }
        for (const fill of ['cm-normal', 'cm-difficult', 'cm-city']) {
            expect(cover, fill).toContain(`fill="${token(fill)}"`)
        }
    })

    it('names the game and its designer, and nothing else', () => {
        expect(texts().map((line) => line.text)).toEqual(['Colorado Midland', 'JOHN BOHRER'])
    })

    it('reads the title at the catalogue card’s 80 px and the designer at the title page’s 200 px', () => {
        const [title, designer] = texts()
        expect((title?.size ?? 0) * (CARD_PX / TILE)).toBeGreaterThanOrEqual(LEGIBLE_NAME_PX)
        expect((designer?.size ?? 0) * (TITLE_PAGE_PX / TILE)).toBeGreaterThanOrEqual(
            LEGIBLE_NAME_PX
        )
    })

    it('fits the title to its band in any system face', () => {
        const [title] = texts()
        const band = /<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"[^>]*fill-opacity/.exec(cover)
        expect(band).not.toBeNull()
        expect(title?.length).toBeDefined()
        expect(title?.length ?? Infinity).toBeLessThan(Number(band?.[2]) - 12)
    })
})
