import { expect, test } from '@playwright/test'
import {
    actionArea,
    createGame,
    expectNoAnimation,
    expectNoRulesText,
    expectNoSidewaysScroll,
    failOnPageErrors,
    table
} from './table.js'

failOnPageErrors()

test.describe('the table shell', () => {
    test('opens a hotseat game on the fixture France with Dana to choose an action, the round and the turn order in the status block', async ({
        page
    }) => {
        await createGame(page)
        await expect(table(page).getByText('Your turn', { exact: true })).toBeVisible()
        await expect(actionArea(page).getByText('Build, or Sell and buy')).toBeVisible()
        const status = table(page).getByRole('region', { name: 'Status' })
        await expect(status.getByText('Round 1 · Empty boxes 0 of 5')).toBeVisible()
        await expect(status.getByRole('img', { name: 'Locomotive' })).toBeVisible()
        await expect(status.locator('.chip')).toHaveCount(4)
        await expectNoRulesText(page)
        await expectNoAnimation(page)
    })

    for (const width of [1880, 1280, 744, 640, 390, 375]) {
        test(`scrolls nothing sideways at ${width} px`, async ({ page, isMobile }) => {
            test.skip(isMobile !== width < 640, 'each width on its own project')
            await page.setViewportSize({ width, height: width < 640 ? 812 : 900 })
            await createGame(page)
            await expectNoSidewaysScroll(page)
        })
    }
})

test.describe('at 1280 × 900', () => {
    test.skip(({ isMobile }) => isMobile, 'desktop only')

    test('the map’s frame is at least 520 px tall on an action choice', async ({ page }) => {
        await createGame(page)
        const frame = await table(page).locator('.board-frame').boundingBox()
        expect(frame?.height ?? 0).toBeGreaterThanOrEqual(520)
    })
})
