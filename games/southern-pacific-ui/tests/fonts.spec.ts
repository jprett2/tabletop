import { expect, test } from '@playwright/test'
import { mapTextWidth } from '../src/lib/fonts/mapMetrics.js'
import { openScenario } from './harness.js'

// The map's names and figures are drawn in the title's own Roboto Condensed, and no name is wider
// on screen than the measure the labels are laid out by.

test('every city name and value is drawn in the title’s face, no wider than its measure', async ({
    page
}) => {
    expect(await openScenario(page, 'Building with rings')).toEqual([])
    await page.evaluate(() => document.fonts.ready)
    const loaded = await page.evaluate(() => document.fonts.check('700 13px "SP Roboto Condensed"'))
    expect(loaded).toBe(true)
    const drawn = await page.evaluate(() =>
        [...document.querySelectorAll<SVGTextElement>('svg.board text.name, svg.board text.value')]
            .slice(0, 400)
            .map((text) => ({
                kind: text.classList.contains('name') ? 'name' : 'value',
                text: text.textContent ?? '',
                family: getComputedStyle(text).fontFamily,
                length: text.getComputedTextLength()
            }))
    )
    expect(drawn.length).toBeGreaterThan(40)
    for (const text of drawn) {
        expect(text.family.startsWith('"SP Roboto Condensed"'), text.text).toBe(true)
    }
    const off = drawn
        .filter((text) => text.kind === 'name')
        .map((text) => ({ ...text, measure: mapTextWidth(text.text, 13) }))
        // Never wider than its box by more than 2%; a kerned pair ("Ty") draws a little narrower.
        .filter((text) => text.length > text.measure * 1.02 || text.length < text.measure * 0.95)
        .map((text) => `${text.text}: ${text.length.toFixed(1)} drawn, ${text.measure.toFixed(1)}`)
    expect(off).toEqual([])
})

test('the interface keeps the platform’s face', async ({ page }) => {
    await openScenario(page, 'Building with rings')
    const family = await page
        .getByRole('region', { name: 'Action' })
        .last()
        .evaluate((box) => getComputedStyle(box).fontFamily)
    expect(family).not.toContain('Roboto Condensed')
})
