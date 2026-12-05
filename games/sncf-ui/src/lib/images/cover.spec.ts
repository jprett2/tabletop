import { describe, expect, it } from 'vitest'
import coverData from './cover.webp?inline'
import readme from './README.md?raw'

type WebpImage = { width: number; height: number; lossy: boolean; alpha: boolean }

// The bytes of an image Vite inlines as a base64 data URL.
function bytesOf(dataUrl: string): Uint8Array {
    const [, base64] = dataUrl.split(',')
    return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
}

// Reads a WebP file's frame size from its RIFF chunks: a lossy frame ("VP8 ") carries its width
// and height after the key frame's start code; a separate alpha chunk means it is not opaque.
function webpImage(data: Uint8Array): WebpImage {
    const fourCc = (at: number) => String.fromCharCode(...data.subarray(at, at + 4))
    const uint32 = (at: number) =>
        data[at] | (data[at + 1] << 8) | (data[at + 2] << 16) | (data[at + 3] << 24)
    expect(fourCc(0)).toBe('RIFF')
    expect(fourCc(8)).toBe('WEBP')
    const chunks = new Map<string, number>()
    for (let at = 12; at + 8 <= data.length; at += 8 + uint32(at + 4) + (uint32(at + 4) % 2)) {
        chunks.set(fourCc(at), at + 8)
    }
    const frame = chunks.get('VP8 ')
    if (frame === undefined) {
        return { width: 0, height: 0, lossy: false, alpha: chunks.has('ALPH') }
    }
    expect([...data.subarray(frame + 3, frame + 6)]).toEqual([0x9d, 0x01, 0x2a])
    return {
        width: (data[frame + 6] | (data[frame + 7] << 8)) & 0x3fff,
        height: (data[frame + 8] | (data[frame + 9] << 8)) & 0x3fff,
        lossy: true,
        alpha: chunks.has('ALPH')
    }
}

describe('the catalogue cover', () => {
    it('is an opaque 482 × 680 lossy WebP of at most 120 KB', () => {
        const cover = bytesOf(coverData)
        expect(cover.byteLength).toBeLessThanOrEqual(120 * 1024)
        expect(webpImage(cover)).toEqual({ width: 482, height: 680, lossy: true, alpha: false })
    })

    it('says beside it how it is rendered', () => {
        expect(readme).toContain('scripts/render-cover.mjs')
    })
})
