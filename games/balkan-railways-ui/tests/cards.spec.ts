import { expect, test, type Page } from '@playwright/test'
import { createGame, failOnPageErrors, map, press, session, settle, table } from './table.js'

failOnPageErrors()

function cards(page: Page) {
    return table(page).locator('[data-cards-panel]').first()
}

// The distinct tops of the cards' rows.
async function rowTops(page: Page): Promise<number[]> {
    const tops = await cards(page)
        .locator('[data-card]')
        .evaluateAll((all) => all.map((card) => Math.round(card.getBoundingClientRect().top)))
    return [...new Set(tops)]
}

test.describe('at 1280 × 900', () => {
    test.skip(({ isMobile }) => isMobile, 'desktop only')

    test('the 19 cards sit under the map in two rows, ten and nine', async ({ page }) => {
        await createGame(page)
        await expect(cards(page).locator('[data-card]')).toHaveCount(19)
        expect(await rowTops(page)).toHaveLength(2)
        const first = await cards(page).locator('[data-card]').nth(9).boundingBox()
        const eleventh = await cards(page).locator('[data-card]').nth(10).boundingBox()
        expect(eleventh?.y ?? 0).toBeGreaterThan(first?.y ?? 0)
        const frame = await table(page).locator('.column .board-frame').first().boundingBox()
        const panel = await cards(page).boundingBox()
        expect(panel?.y ?? 0).toBeGreaterThan((frame?.y ?? 0) + (frame?.height ?? 0) - 1)
    })

    test('pointing at a card marks its city, and in a purchase a gold card buys it', async ({
        page
    }) => {
        await createGame(page)
        const ljubljana = cards(page).locator('[data-card="card.ljubljana"]')
        await ljubljana.hover()
        await expect(map(page).locator('[data-city-mark]')).toHaveCount(1)
        await page.mouse.move(0, 0)
        await expect(map(page).locator('[data-city-mark]')).toHaveCount(0)

        await session(page, (current) => current.chooseAction('purchase'))
        await settle(page)
        await expect(cards(page).locator('[data-buyable="true"]')).toHaveCount(19)
        await press(page, ljubljana)
        await expect(ljubljana).toHaveAttribute('data-buyable', 'false')
        const holder = await session(
            page,
            (current) => current.gameState.cards['card.ljubljana']?.playerId
        )
        expect(holder).toBeDefined()
        await expect(ljubljana).toHaveAccessibleName(/^Ljubljana \$4, /)
    })
})

test.describe('at 390 × 844', () => {
    test.skip(({ isMobile }) => !isMobile, 'phone only')

    test('the cards are in the right pane, two columns, each at least 34 px tall', async ({
        page
    }) => {
        await createGame(page)
        const pane = table(page).locator('.end-column [data-cards-panel]')
        await expect(pane.locator('[data-card]')).toHaveCount(19)
        await expect(table(page).locator('.column [data-cards-panel]')).toHaveCount(0)
        const lefts = await pane
            .locator('[data-card]')
            .evaluateAll((all) => all.map((card) => Math.round(card.getBoundingClientRect().left)))
        expect(new Set(lefts).size).toBe(2)
        const heights = await pane
            .locator('[data-card]')
            .evaluateAll((all) => all.map((card) => card.getBoundingClientRect().height))
        expect(Math.min(...heights)).toBeGreaterThanOrEqual(34)
    })
})
