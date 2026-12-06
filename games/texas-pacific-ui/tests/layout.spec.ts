import { expect, test } from '@playwright/test'
import {
    actionArea,
    boardFrame,
    createGame,
    expectNoAnimation,
    expectNoSidewaysScroll,
    failOnPageErrors,
    map,
    playInitialAuctionsByHand
} from './table.js'

failOnPageErrors()

test.describe('the table at 1280', () => {
    test('gives the map frame at least 520 px on a Decision turn, under a full-width action box', async ({
        page
    }) => {
        await createGame(page)
        await playInitialAuctionsByHand(page)
        const frame = await boardFrame(page).boundingBox()
        const box = await actionArea(page).boundingBox()
        if (!frame || !box) throw Error('No frame or action box')
        expect(frame.height).toBeGreaterThanOrEqual(520)
        expect(Math.abs(box.width - frame.width)).toBeLessThan(1)
        expect(Math.abs(box.x - frame.x)).toBeLessThan(1)
        expect(frame.y).toBeGreaterThan(box.y + box.height)
        await expectNoAnimation(page)
    })
})

test('rests the whole map in a 520 px frame on a narrow desktop at 744', async ({ page }) => {
    await page.setViewportSize({ width: 744, height: 900 })
    await createGame(page)
    const frame = await boardFrame(page).boundingBox()
    expect(frame?.height ?? 0).toBeGreaterThanOrEqual(520)
    await expect
        .poll(async () => {
            const shown = await boardFrame(page).boundingBox()
            const board = await map(page).boundingBox()
            if (!shown || !board) return false
            return board.width <= shown.width + 0.5 && board.height <= shown.height + 0.5
        })
        .toBe(true)
})

for (const width of [1880, 1280, 744, 640]) {
    test(`never scrolls sideways at ${width} px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await createGame(page)
        await expectNoSidewaysScroll(page)
        await playInitialAuctionsByHand(page)
        await expectNoSidewaysScroll(page)
    })
}
