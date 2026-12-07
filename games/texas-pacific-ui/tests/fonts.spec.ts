import { expect, test } from '@playwright/test'
import { figureWidth } from '../src/lib/fonts/figureMetrics.js'
import { actionArea, createGame, failOnPageErrors, map, table } from './table.js'

failOnPageErrors()

test('the map’s names are set in the title’s own Roboto Condensed, as wide as the layout measures them', async ({
    page
}) => {
    await createGame(page)
    // The title's face is among the page's fonts and has loaded (a family the page lacks would
    // pass `document.fonts.check`, so the face itself is looked for).
    const faces = await page.evaluate(async () => {
        await document.fonts.ready
        return [...document.fonts]
            .filter((face) => face.family.replace(/["']/g, '') === 'TP Roboto Condensed')
            .map((face) => `${face.weight} ${face.status}`)
    })
    expect(faces).toEqual(['700 loaded'])
    const lines = await map(page)
        .locator('.map-layer text.figure')
        .evaluateAll((texts) =>
            texts.map((text) => ({
                text: text.textContent ?? '',
                fontSize: Number(text.getAttribute('font-size')),
                family: getComputedStyle(text).fontFamily,
                weight: getComputedStyle(text).fontWeight,
                width: text instanceof SVGTextElement ? text.getComputedTextLength() : 0
            }))
        )
    expect(lines.length).toBeGreaterThan(20)
    for (const line of lines) {
        expect(line.family, line.text).toContain('TP Roboto Condensed')
        expect(line.weight, line.text).toBe('700')
        // The drawn width, in map units, within 3% of the face's advances (kerning and the
        // screen's glyph positions move a short line by a little either way).
        const ratio = line.width / figureWidth(line.text, line.fontSize)
        expect(Math.abs(ratio - 1), line.text).toBeLessThan(0.03)
    }
})

test('the palette is the title’s own, on its root, and the interface keeps the platform’s face', async ({
    page
}) => {
    await createGame(page)
    const tokens = await table(page).evaluate((root) => ({
        onRoot: getComputedStyle(root).getPropertyValue('--tp-ink').trim(),
        onPage: getComputedStyle(document.documentElement).getPropertyValue('--tp-ink').trim()
    }))
    expect(tokens.onRoot).toBe('#1f2a36')
    expect(tokens.onPage).toBe('')
    const band = await actionArea(page).evaluate((area) => getComputedStyle(area).fontFamily)
    expect(band).not.toContain('Roboto Condensed')
})
