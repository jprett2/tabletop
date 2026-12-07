import { describe, expect, it } from 'vitest'
import { appCss } from '$lib/testing/paletteSource.js'
import gameTable from '$lib/components/GameTable.svelte?raw'
import { FiguresFamily, FontFaces } from './fonts.js'

// Every font file in this folder, by name, as the URL the table loads it from and as its bytes.
const urls = import.meta.glob<string>('./*.{woff2,woff,ttf,otf}', {
    eager: true,
    import: 'default'
})
const inline = import.meta.glob<string>('./*.{woff2,woff,ttf,otf}', {
    query: '?inline',
    eager: true,
    import: 'default'
})
const licences = import.meta.glob<string>('./*.txt', {
    query: '?raw',
    eager: true,
    import: 'default'
})

const fonts = Object.keys(urls)

// A face's licence is its family's OFL text: `RobotoCondensed-Bold-Latin.woff2` is under
// `RobotoCondensed-OFL.txt`.
function licenceOf(font: string): string {
    return `${font.replace(/-.*$|\.\w+$/, '')}-OFL.txt`
}

// The first four bytes of an inlined file, which name its format.
function signature(dataUrl: string): string {
    return atob(dataUrl.slice(dataUrl.indexOf(',') + 1, dataUrl.indexOf(',') + 9)).slice(0, 4)
}

// The size of an inlined file, from its base64.
function byteLength(dataUrl: string): number {
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
    return (base64.length * 3) / 4 - (base64.match(/=+$/)?.[0].length ?? 0)
}

describe('fonts', () => {
    it('every font file has its OFL text beside it', () => {
        expect(fonts.length).toBeGreaterThan(0)
        for (const font of fonts) {
            const licence = licences[licenceOf(font)]
            expect(licence, `${font} has no ${licenceOf(font)}`).toBeDefined()
            expect(licence).toContain('SIL OPEN FONT LICENSE Version 1.1')
        }
    })

    it('every file is a face the table loads through CustomFont', () => {
        expect(FontFaces.map((face) => face.url).sort()).toEqual(Object.values(urls).sort())
        expect(gameTable).toMatch(
            /\{#each FontFaces as face \(face\.url\)\}\s*<CustomFont\s[^>]*url=\{face\.url\}/
        )
    })

    it('loads one face, Roboto Condensed at 700, for the map’s names and figures only', () => {
        expect(FontFaces).toEqual([
            expect.objectContaining({ family: FiguresFamily, weight: '700', style: 'normal' })
        ])
        expect(appCss).toContain(
            `--tp-font-figures: '${FiguresFamily}', 'Arial Narrow', sans-serif;`
        )
        // The interface keeps the platform's face: the palette names no family for it.
        expect(appCss).not.toMatch(/--tp-font-(?!figures)/)
    })

    it('ships no family whose licence reserves its name, so each may ship as its Latin face', () => {
        // A reserved name is declared in the copyright notice, above the licence's own text.
        const reserved = Object.entries(licences).filter(([, text]) =>
            /Reserved Font Name/.test(text.split('This Font Software is licensed')[0])
        )
        expect(reserved.map(([name]) => name)).toEqual([])
    })

    it('every font ships as WOFF2, the web’s compressed form, the Latin face under 30 KB', () => {
        expect(fonts.filter((name) => !name.endsWith('.woff2'))).toEqual([])
        for (const font of fonts) {
            expect(signature(inline[font])).toBe('wOF2')
            expect(byteLength(inline[font])).toBeLessThan(30_000)
        }
    })
})
