import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    boardFrame,
    clipHarnessBar,
    createGame,
    expectNoSidewaysScroll,
    failOnPageErrors,
    table
} from './table.js'

failOnPageErrors()

// The four choices lie whole inside the action box.
async function choicesWhole(page: Page) {
    const box = await actionArea(page).boundingBox()
    const choices = await actionArea(page)
        .locator('button.choice')
        .evaluateAll((all) => all.map((button) => button.getBoundingClientRect().toJSON()))
    expect(choices).toHaveLength(4)
    for (const choice of choices) {
        expect(choice.left).toBeGreaterThanOrEqual((box?.x ?? 0) - 0.5)
        expect(choice.right).toBeLessThanOrEqual((box?.x ?? 0) + (box?.width ?? 0) + 0.5)
    }
}

test.describe('desktop widths', () => {
    test.skip(({ isMobile }) => isMobile, 'desktop only')

    for (const width of [1280, 1880, 744, 640]) {
        test(`nothing scrolls sideways at ${width} px, the choices whole, the side column shown`, async ({
            page
        }) => {
            await page.setViewportSize({ width, height: 900 })
            await createGame(page)
            await expectNoSidewaysScroll(page)
            await choicesWhole(page)
            await expect(table(page).locator('.column [data-side-column]')).toBeVisible()
        })
    }

    for (const width of [744, 640]) {
        test(`at ${width} px the platform sidebar sits beside the game column`, async ({
            page
        }) => {
            await page.setViewportSize({ width, height: 900 })
            await createGame(page)
            const side = await table(page).locator('.side-column').first().boundingBox()
            const game = await table(page).locator('.game-column').first().boundingBox()
            expect(side && game && side.x + side.width <= game.x).toBe(true)
            expect(game && game.x + game.width <= width + 0.5).toBe(true)
        })

        test(`at ${width} px the map takes the game column's width and the side column sits under it`, async ({
            page
        }) => {
            await page.setViewportSize({ width, height: 900 })
            await createGame(page)
            const frame = await boardFrame(page).boundingBox()
            const action = await actionArea(page).boundingBox()
            const side = await table(page).locator('.column [data-side-column]').boundingBox()
            expect(frame && action && Math.abs(frame.width - action.width) <= 1).toBe(true)
            expect(frame && frame.height >= 320).toBe(true)
            expect(frame && side && frame.y + frame.height <= side.y).toBe(true)
            // The map's control bar, the Board look button last, lies whole inside the frame.
            const look = await table(page)
                .getByRole('button', { name: /^Board look/ })
                .boundingBox()
            expect(frame && look && look.x + look.width <= frame.x + frame.width).toBe(true)
        })
    }
})

test.describe('phone widths', () => {
    test.skip(({ isMobile }) => !isMobile, 'phone only')

    for (const width of [390, 375]) {
        test(`nothing scrolls sideways at ${width} px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 812 })
            await clipHarnessBar(page)
            await createGame(page)
            expect(await page.evaluate(() => window.innerWidth)).toBe(width)
            await expectNoSidewaysScroll(page)
            await choicesWhole(page)
        })
    }
})
