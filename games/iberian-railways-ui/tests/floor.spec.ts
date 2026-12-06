import { expect, test } from '@playwright/test'
import {
    actionArea,
    boardFrame,
    createGame,
    failOnPageErrors,
    map,
    session,
    settle
} from './table.js'

failOnPageErrors()

test.describe('at 1280 × 900', () => {
    test.skip(({ isMobile }) => isMobile, 'desktop only')

    test('the map’s frame is at least 520 px tall and the action box at most 110 px on an action choice', async ({
        page
    }) => {
        await createGame(page)
        await expect(actionArea(page).getByText('Choose an action')).toBeVisible()
        const frame = await boardFrame(page).boundingBox()
        const box = await actionArea(page).boundingBox()
        expect(frame?.height ?? 0).toBeGreaterThanOrEqual(520)
        expect(box?.height ?? Infinity).toBeLessThanOrEqual(110)
    })
})

test.describe('at 390 × 844', () => {
    test.skip(({ isMobile }) => !isMobile, 'phone only')

    test('the first turn shows the whole board, and a staged Start’s picks are at least 37 px, whole in view', async ({
        page
    }) => {
        await createGame(page)
        const frame = await boardFrame(page).boundingBox()
        expect(frame?.height ?? 0).toBeGreaterThanOrEqual(400)
        const start = await session(page, (current) =>
            current.actionChoices.find((choice) => String(choice.space) === 'start')
        )
        expect(start?.enabled).toBe(true)
        await page.evaluate(() =>
            window.brSession.chooseAction(window.brSession.actionChoices[0].space)
        )
        await settle(page)
        await page.evaluate(() => window.brSession.pressHex('hex.9-17'))
        await settle(page)
        const toledo = map(page).locator('polygon.target[data-pick="hex.10-16"]')
        await expect(toledo).toBeInViewport({ ratio: 1 })
        const width = async () => (await toledo.boundingBox())?.width ?? 0
        await expect.poll(width).toBeGreaterThanOrEqual(37)
    })
})
