import { expect, test } from '@playwright/test'
import { actionArea, createGame, failOnPageErrors, map, table } from './table.js'

failOnPageErrors()

test.skip(({ isMobile }) => isMobile, 'desktop only: the phone draws the same faces')

test('the map’s names and figures and the card names are set in the title’s own Roboto Condensed; the interface keeps the platform’s face', async ({
    page
}) => {
    await createGame(page)
    await expect
        .poll(() => page.evaluate(() => document.fonts.check('700 12px "BR Roboto Condensed"')))
        .toBe(true)
    const family = (selector: string) =>
        table(page)
            .locator(selector)
            .first()
            .evaluate((element) => getComputedStyle(element).fontFamily)
    expect(await family('svg.board text.name')).toMatch(/^"BR Roboto Condensed"/)
    expect(await family('[data-margin-panel] text.limit')).toMatch(/^"BR Roboto Condensed"/)
    expect(await family('[data-cards-panel] .card .name')).toMatch(/^"BR Roboto Condensed"/)
    expect(await family('[data-cards-panel] .card .value')).not.toContain('Roboto Condensed')
    expect(
        await actionArea(page)
            .locator('button')
            .first()
            .evaluate((element) => getComputedStyle(element).fontFamily)
    ).not.toContain('Roboto Condensed')
})

test('every name is drawn at its own width in the face, as the layout measures it', async ({
    page
}) => {
    await createGame(page)
    await page.evaluate(() => document.fonts.load('700 12px "BR Roboto Condensed"'))
    // Each name's line set again without its fixed length: the face's own width against the
    // width the layout gives it, for the lines the layout leaves unsqueezed.
    const lines = await map(page)
        .locator('text.name')
        .evaluateAll((names) =>
            names.map((name) => {
                const svg = name.closest('svg')
                const free = name.cloneNode(true)
                if (!(free instanceof SVGTextElement) || !svg) return { text: '', drawn: 0, own: 0 }
                free.removeAttribute('textLength')
                free.removeAttribute('lengthAdjust')
                svg.append(free)
                const own = free.getComputedTextLength()
                free.remove()
                return {
                    text: name.textContent ?? '',
                    drawn: Number(name.getAttribute('textLength')),
                    own
                }
            })
        )
    expect(lines.length).toBeGreaterThan(40)
    const unsqueezed = lines.filter((line) => line.own <= line.drawn * 1.02)
    expect(unsqueezed.length).toBeGreaterThan(lines.length * 0.75)
    const off = unsqueezed.filter((line) => Math.abs(line.own - line.drawn) > line.drawn * 0.02)
    expect(off).toEqual([])
})
