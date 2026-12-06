import { expect, test, type Page } from '@playwright/test'
import { boardFrame, createGame, failOnPageErrors, map, press, session, table } from './table.js'

failOnPageErrors()

function side(page: Page) {
    return table(page).locator('.column [data-side-column]').first()
}

function cards(page: Page) {
    return side(page).locator('[data-cards]')
}

test.describe('at 1280 × 900', () => {
    test.skip(({ isMobile }) => isMobile, 'desktop only')

    test('beside the map: the turn and seats, the Actions panel, the Build limit and the sixteen cards', async ({
        page
    }) => {
        await createGame(page)
        const frame = await boardFrame(page).boundingBox()
        const column = await side(page).boundingBox()
        expect(column && frame && column.x >= frame.x + frame.width).toBe(true)
        expect(column?.width ?? 0).toBeCloseTo(196, 0)
        await expect(side(page).locator('[data-turn-order]')).toContainText('Turn 1')
        await expect(side(page).locator('[data-turn-order] [data-seat-chip]')).toHaveCount(4)
        await expect(side(page).locator('[data-turn-order] .seat.acting')).toHaveCount(1)
        await expect(side(page).locator('[data-action-row="expand"] [data-seat-chip]')).toHaveCount(
            4
        )
        await expect(side(page).locator('[data-build-limit="3"] .limit.current')).toHaveText('3')
        await expect(cards(page).locator('[data-card]')).toHaveCount(16)
        await expect(cards(page).locator('[data-card]').first()).toHaveAccessibleName('$5 Lisbon')
        // Every card row is whole inside the column at this size.
        const last = await cards(page).locator('[data-card]').last().boundingBox()
        expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(
            (column?.y ?? 0) + (column?.height ?? 0) + 0.5
        )
    })

    test('pointing at a card marks its city; in a purchase a gold-edged card is picked, outlined and bought', async ({
        page
    }) => {
        await createGame(page)
        const porto = cards(page).locator('[data-card="card.porto"]')
        await porto.hover()
        await expect(map(page).locator('[data-city-mark]')).toHaveCount(0)

        await press(page, table(page).getByRole('button', { name: 'Purchase', exact: true }))
        await expect(cards(page).locator('button.buyable')).toHaveCount(16)
        await press(page, porto)
        await expect(porto).toHaveAttribute('aria-pressed', 'true')
        await porto.hover()
        await expect(map(page).locator('[data-city-mark]')).toHaveCount(1)
        await press(page, table(page).getByRole('button', { name: 'Buy', exact: true }))
        await expect(cards(page).locator('button.buyable')).toHaveCount(0)
        const holder = await session(
            page,
            (current) => current.gameState.cards['card.porto']?.playerId
        )
        expect(holder).toBeDefined()
        await expect(porto).toHaveAccessibleName(/^\$4 Porto, /)
    })
})

test.describe('at 390 × 844', () => {
    test.skip(({ isMobile }) => !isMobile, 'phone only')

    test('the side column is in the right pane, the cards in two columns, each at least 34 px tall', async ({
        page
    }) => {
        await createGame(page)
        const pane = table(page).locator('.end-column [data-side-column]')
        await expect(pane.locator('[data-card]')).toHaveCount(16)
        await expect(table(page).locator('.column [data-side-column]')).toHaveCount(0)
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
