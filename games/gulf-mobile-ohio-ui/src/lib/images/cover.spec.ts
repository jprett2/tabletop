import { describe, expect, it } from 'vitest'
import { UiDefinition } from '$lib/definitions/definition.js'

// The catalogue cover, as the other cube rails titles here keep theirs: a 482 × 680 lossy WebP
// that scripts/render-cover.mjs renders from the table's own map.
const WIDTH = 482
const HEIGHT = 680
// Wabash Cannonball's cover, the largest of the cube rails covers rendered this way, in bytes.
const LARGEST_COVER_BYTES = 55_540

// Every image file under src, and the cover's bytes inlined, read by Vite's glob rather than from
// the file system.
const images = import.meta.glob('/src/**/*.{webp,png,jpg,jpeg,gif,avif,bmp,ico,svg}')
const inlined = import.meta.glob<string>('./cover.webp', {
    query: '?inline',
    eager: true,
    import: 'default'
})

function coverBytes(): Uint8Array {
    const dataUrl = inlined['./cover.webp']
    if (dataUrl === undefined) {
        throw new Error('src/lib/images holds no cover.webp')
    }
    return Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (char) =>
        char.charCodeAt(0)
    )
}

function ascii(bytes: Uint8Array, from: number, length: number): string {
    return String.fromCharCode(...bytes.subarray(from, from + length))
}

// A lossy WebP's width and height, from its first chunk: the extended header (VP8X), which holds
// the canvas size less one in 24 bits each, or the simple one (VP8 ), whose key frame holds them in
// 14 bits each.
function webpSize(bytes: Uint8Array): { width: number; height: number } {
    const chunk = ascii(bytes, 12, 4)
    const u24 = (at: number) => bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16)
    const u14 = (at: number) => (bytes[at] | (bytes[at + 1] << 8)) & 0x3fff
    if (chunk === 'VP8X') {
        return { width: u24(24) + 1, height: u24(27) + 1 }
    }
    if (chunk === 'VP8 ') {
        return { width: u14(26), height: u14(28) }
    }
    throw new Error(`Not a lossy WebP: first chunk "${chunk}"`)
}

describe('the cover', () => {
    it('is a 482 × 680 WebP', () => {
        const bytes = coverBytes()
        expect(ascii(bytes, 0, 4)).toBe('RIFF')
        expect(ascii(bytes, 8, 4)).toBe('WEBP')
        expect(webpSize(bytes)).toEqual({ width: WIDTH, height: HEIGHT })
    })

    it('is no larger than the cube rails covers already in the catalogue', () => {
        expect(coverBytes().length).toBeLessThanOrEqual(LARGEST_COVER_BYTES)
    })

    it('is the picture the catalogue shows for the title', () => {
        expect(UiDefinition.info.thumbnailUrl).toMatch(/\/cover\.webp$/)
    })

    it('is the only image file in the title’s source', () => {
        expect(Object.keys(images)).toEqual(['/src/lib/images/cover.webp'])
    })
})
