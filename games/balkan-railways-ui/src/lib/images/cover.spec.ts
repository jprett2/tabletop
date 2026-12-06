import { describe, expect, it } from 'vitest'
import { UiDefinition } from '$lib/definitions/definition.js'
import coverUrl from './cover.webp'
import coverInline from './cover.webp?inline'

// The catalogue's cube rails covers are all 482 × 680.
const WIDTH = 482
const HEIGHT = 680

// Every image file the title's source holds.
const images = Object.keys(
    import.meta.glob('/src/**/*.{svg,png,jpg,jpeg,gif,webp,avif}', { query: '?url' })
)

function coverBytes(): Uint8Array {
    const base64 = /^data:image\/webp;base64,(.+)$/.exec(coverInline)?.[1]
    expect(base64, 'the cover inlines as a WebP data URI').toBeDefined()
    return Uint8Array.from(atob(base64 ?? ''), (char) => char.charCodeAt(0))
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
    return String.fromCharCode(...bytes.subarray(start, end))
}

const uint24 = (bytes: Uint8Array, at: number) =>
    (bytes[at] ?? 0) | ((bytes[at + 1] ?? 0) << 8) | ((bytes[at + 2] ?? 0) << 16)
const uint16 = (bytes: Uint8Array, at: number) => (bytes[at] ?? 0) | ((bytes[at + 1] ?? 0) << 8)

// The canvas size from the first chunk of a WebP file: extended (VP8X), lossy (VP8) or lossless
// (VP8L).
function webpSize(bytes: Uint8Array): { width: number; height: number } {
    const chunk = ascii(bytes, 12, 16)
    if (chunk === 'VP8X') {
        return { width: uint24(bytes, 24) + 1, height: uint24(bytes, 27) + 1 }
    }
    if (chunk === 'VP8 ') {
        return { width: uint16(bytes, 26) & 0x3fff, height: uint16(bytes, 28) & 0x3fff }
    }
    if (chunk === 'VP8L') {
        const bits =
            (bytes[21] ?? 0) |
            ((bytes[22] ?? 0) << 8) |
            ((bytes[23] ?? 0) << 16) |
            ((bytes[24] ?? 0) << 24)
        return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
    }
    throw new Error(`not a WebP image chunk: ${chunk}`)
}

describe('the cover', () => {
    it('is a WebP file', () => {
        const bytes = coverBytes()
        expect(ascii(bytes, 0, 4)).toBe('RIFF')
        expect(ascii(bytes, 8, 12)).toBe('WEBP')
        expect(['VP8 ', 'VP8L', 'VP8X']).toContain(ascii(bytes, 12, 16))
    })

    it('is 482 × 680, the size of the other cube rails covers', () => {
        expect(webpSize(coverBytes())).toEqual({ width: WIDTH, height: HEIGHT })
    })

    it('is the thumbnail the title’s definition gives the catalogue', () => {
        expect(coverUrl).toMatch(/cover\.webp$/)
        expect(UiDefinition.info.thumbnailUrl).toBe(coverUrl)
    })

    it('is the title’s only image file, so every image it ships is used', () => {
        expect(images).toEqual(['/src/lib/images/cover.webp'])
    })
})
