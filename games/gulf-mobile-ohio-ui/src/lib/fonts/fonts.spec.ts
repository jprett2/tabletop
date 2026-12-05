import { describe, expect, it } from 'vitest'
import { BOARD_MAPS, MAP_IDS } from '@tabletop/gulf-mobile-ohio'
import { largeFixtureBoardFor } from '@tabletop/gulf-mobile-ohio/testing'
import { declaredValue } from '$lib/testing/paletteSource.js'
import gameTable from '$lib/components/GameTable.svelte?raw'
import { FontFaces, MapFamily } from './fonts.js'
import { MAP_ADVANCES, mapTextWidth } from './mapMetrics.js'

// The map's own face, after Colorado Midland's and Wabash Cannonball's fonts specs.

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

// Every board the table draws: each map's own and the large test board the harness plays on.
const boards = [
    ...MAP_IDS.map((mapId) => BOARD_MAPS[mapId]),
    ...MAP_IDS.map((mapId) => largeFixtureBoardFor(mapId))
]

describe('the map’s font', () => {
    it('ships one face, Roboto Condensed bold, with its OFL text beside it', () => {
        expect(fonts).toEqual(['./RobotoCondensed-Bold-Latin.woff2'])
        for (const font of fonts) {
            const licence = licences[licenceOf(font)]
            expect(licence, `${font} has no ${licenceOf(font)}`).toBeDefined()
            expect(licence).toContain('SIL OPEN FONT LICENSE Version 1.1')
            expect(licence).toContain('The Roboto Project Authors')
        }
    })

    it('loads the face through CustomFont, at 700, under a family named for the title', () => {
        expect(FontFaces).toEqual([
            {
                family: MapFamily,
                url: urls['./RobotoCondensed-Bold-Latin.woff2'],
                weight: '700',
                style: 'normal'
            }
        ])
        expect(MapFamily).toBe('GMO Roboto Condensed')
        expect(gameTable).toMatch(
            /\{#each FontFaces as face \(face\.url\)\}\s*<CustomFont\s[^>]*url=\{face\.url\}/
        )
    })

    it('sets only the map’s names, tags and figures in it: the interface keeps the platform’s face', () => {
        expect(declaredValue('gmo-font-map')).toBe(`'${MapFamily}', 'Arial Narrow', sans-serif`)
        expect(declaredValue('gmo-font-ui')).not.toContain(MapFamily)
        expect(declaredValue('gmo-font-ui')).not.toContain('Condensed')
    })

    it('ships no family whose licence reserves its name, so it may ship as its Latin face', () => {
        const reserved = Object.entries(licences).filter(([, text]) =>
            /Reserved Font Name/.test(text.split('This Font Software is licensed')[0])
        )
        expect(reserved.map(([name]) => name)).toEqual([])
    })

    it('ships the face as WOFF2, the web’s compressed form, of about 26 KB', () => {
        for (const font of fonts) {
            expect(font.endsWith('.woff2')).toBe(true)
            const data = inline[font] ?? ''
            expect(signature(data)).toBe('wOF2')
            const bytes = atob(data.slice(data.indexOf(',') + 1)).length
            expect(bytes).toBeLessThan(30_000)
        }
    })

    it('measures every glyph of every city name and railroad tag on every board from the face’s own advances', () => {
        const words = boards.flatMap((board) => [
            ...board.cities.map((city) => city.name),
            ...board.railroads.map((railroad) => railroad.abbreviation)
        ])
        const glyphs = new Set([...words, '$3', '+1', '2'].flatMap((word) => [...word]))
        const missing = [...glyphs].filter((glyph) => MAP_ADVANCES[glyph] === undefined)
        expect(missing).toEqual([])
        // Condensed: an "n" is under half an em, an "M" three quarters.
        expect(mapTextWidth('n', 1)).toBeLessThan(0.5)
        expect(mapTextWidth('M', 10)).toBeCloseTo(7.59, 2)
    })
})
