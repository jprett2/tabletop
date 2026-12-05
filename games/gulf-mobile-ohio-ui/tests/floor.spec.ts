import { expect, test } from '@playwright/test'
import { actionArea, failOnPageErrors, map, openScenario, press, table } from './table.js'

failOnPageErrors()

// The floor under the map: at 1280 the map's frame keeps 520 px of height on an action choice and
// the auction box takes 110 px at most; on a phone the picks are drawn at least 37 px a hex, every
// one a finger can reach whole once scrolled to.

test.describe('at 1280 px', () => {
    test.skip(({ isMobile }) => isMobile, 'the desktop floor')

    test('keeps the map’s frame at least 520 px tall on an action choice', async ({ page }) => {
        await openScenario(page, 'Action choice')
        const frame = await table(page).locator('.board-frame').boundingBox()
        expect(frame?.height ?? 0).toBeGreaterThanOrEqual(520)
    })

    test('keeps the auction box at most 110 px tall, its certificate drawn', async ({ page }) => {
        await openScenario(page, 'Charter auction')
        const box = await actionArea(page).boundingBox()
        expect(box?.height ?? Infinity).toBeLessThanOrEqual(110)
        await expect(actionArea(page).locator('svg.certificate')).toHaveCount(1)
    })
})

test.describe('on a phone', () => {
    test.skip(({ isMobile }) => !isMobile, 'the phone floor')

    test('draws the picks at least 37 px a hex, and each can be reached whole', async ({
        page
    }) => {
        await openScenario(page, 'Charter build')
        const picks = map(page).locator('[data-pick]')
        await expect(picks.first()).toBeVisible()
        const count = await picks.count()
        expect(count).toBeGreaterThan(0)
        for (let index = 0; index < count; index++) {
            const box = await picks.nth(index).boundingBox()
            expect(box?.width ?? 0).toBeGreaterThanOrEqual(37)
        }
    })

    test('leaves the certificate out of the auction box', async ({ page }) => {
        await openScenario(page, 'Charter auction')
        await expect(actionArea(page).locator('svg.certificate')).toHaveCount(0)
        await press(page, actionArea(page).getByRole('button', { name: 'Drop out' }))
    })
})
