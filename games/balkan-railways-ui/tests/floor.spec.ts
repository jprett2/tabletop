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

    test('the map rests at no less than 37 px a hex, and a Start’s picks are at least 37 px, one whole in view', async ({
        page
    }) => {
        await createGame(page)
        const frame = await boardFrame(page).boundingBox()
        expect(frame?.height).toBe(520)
        const hexWidth = async () =>
            map(page).evaluate((svg) => {
                const hex = svg.querySelector('polygon.hex')
                return hex ? hex.getBoundingClientRect().width : 0
            })
        await expect.poll(hexWidth).toBeGreaterThanOrEqual(37)
        await session(page, (current) => current.chooseAction(current.actionChoices[0].space))
        await settle(page)
        const picks = map(page).locator('g.pick polygon.hit')
        await expect(picks.first()).toBeAttached()
        const nearest = async () =>
            map(page).evaluate((svg) => {
                const view = svg.closest('.board-frame')?.getBoundingClientRect()
                if (!view) return -1
                const centre = { x: view.x + view.width / 2, y: view.y + view.height / 2 }
                let best = -1
                let distance = Infinity
                svg.querySelectorAll('g.pick polygon.hit').forEach((hex, index) => {
                    const box = hex.getBoundingClientRect()
                    const inside =
                        box.left >= view.left &&
                        box.right <= view.right &&
                        box.top >= view.top &&
                        box.bottom <= view.bottom
                    const away = Math.hypot(
                        box.x + box.width / 2 - centre.x,
                        box.y + box.height / 2 - centre.y
                    )
                    if (inside && away < distance) {
                        best = index
                        distance = away
                    }
                })
                return best
            })
        await expect.poll(nearest).toBeGreaterThanOrEqual(0)
        const hex = picks.nth(await nearest())
        await expect(hex).toBeInViewport({ ratio: 1 })
        expect((await hex.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(37)
    })
})
