import { expect, test } from '@playwright/test'
import { mapTextWidth } from '../src/lib/fonts/mapMetrics.js'
import { actionArea, failOnPageErrors, map, openScenario, table } from './table.js'

failOnPageErrors()

// After Colorado Midland's fonts spec: the map's own face in the browser, as the layout measures it.
test('sets the map’s names in the title’s own Roboto Condensed, as wide as the layout measures them', async ({
    page,
    isMobile
}) => {
    test.skip(isMobile, 'One measure is enough')
    await openScenario(page, 'Action choice')
    const loaded = await page.evaluate(async () => {
        await document.fonts.ready
        return document.fonts.check('700 12px "GMO Roboto Condensed"')
    })
    expect(loaded).toBe(true)
    const lines = await map(page)
        .locator('text.name:not([textLength])')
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
        expect(line.family, line.text).toContain('GMO Roboto Condensed')
        // The drawn width, in map units, within 2% of the face's advances.
        expect(
            Math.abs(line.width / mapTextWidth(line.text, line.fontSize) - 1),
            line.text
        ).toBeLessThan(0.02)
    }
})

test('keeps the palette on the title’s root, and the interface in the platform’s face', async ({
    page
}) => {
    await openScenario(page, 'Action choice')
    const tokens = await table(page).evaluate((root) => ({
        onRoot: getComputedStyle(root).getPropertyValue('--gmo-railroad-yellow').trim(),
        onPage: getComputedStyle(document.documentElement)
            .getPropertyValue('--gmo-railroad-yellow')
            .trim()
    }))
    expect(tokens.onRoot).toBe('#f2e04a')
    expect(tokens.onPage).toBe('')
    const band = await actionArea(page).evaluate((area) => getComputedStyle(area).fontFamily)
    expect(band).not.toContain('Roboto Condensed')
})
