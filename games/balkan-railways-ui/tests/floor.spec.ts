import { expect, test } from '@playwright/test'
import { actionArea, boardFrame, createGame, failOnPageErrors } from './table.js'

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
