import { expect, test } from '@playwright/test'
import { mapTextWidth } from '../src/lib/fonts/mapMetrics.js'
import { createGame, failOnPageErrors, map, table } from './table.js'

failOnPageErrors()

test('the map’s names are set in the title’s own Roboto Condensed, as wide as the layout measures them', async ({
    page
}, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'One measure is enough')
    await createGame(page)
    const loaded = await page.evaluate(async () => {
        await document.fonts.ready
        return document.fonts.check('700 12px "CM Roboto Condensed"')
    })
    expect(loaded).toBe(true)
    // Zoomed in until names show.
    const zoomIn = table(page).getByRole('button', { name: 'Zoom in' })
    for (
        let press = 0;
        press < 6 && (await map(page).locator('text.name').count()) === 0;
        press++
    ) {
        await zoomIn.click()
        await page.waitForTimeout(600)
    }
    const lines = await map(page)
        .locator('text.name')
        .evaluateAll((texts) =>
            texts.map((text) => ({
                text: text.textContent ?? '',
                fontSize: Number(text.getAttribute('font-size')),
                family: getComputedStyle(text).fontFamily,
                width: text instanceof SVGTextElement ? text.getComputedTextLength() : 0
            }))
        )
    expect(lines.length).toBeGreaterThan(0)
    for (const line of lines) {
        expect(line.family, line.text).toContain('CM Roboto Condensed')
        // The drawn width, in map units, within 2% of the face's advances.
        expect(
            Math.abs(line.width / mapTextWidth(line.text, line.fontSize) - 1),
            line.text
        ).toBeLessThan(0.02)
    }
})

test('the palette is the title’s own, on its root, and the interface keeps the platform’s face', async ({
    page
}) => {
    await createGame(page)
    const tokens = await table(page).evaluate((root) => ({
        onRoot: getComputedStyle(root).getPropertyValue('--cm-ink').trim(),
        onPage: getComputedStyle(document.documentElement).getPropertyValue('--cm-ink').trim(),
        band: getComputedStyle(root.querySelector('.action-area') ?? root).fontFamily
    }))
    expect(tokens.onRoot).toBe('#1f2a36')
    expect(tokens.onPage).toBe('')
    expect(tokens.band).not.toContain('Roboto Condensed')
})
