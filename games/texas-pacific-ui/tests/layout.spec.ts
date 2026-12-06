import { expect, test, type Page } from '@playwright/test'
import { RailroadId } from '@tabletop/texas-pacific'
import {
    actionArea,
    boardFrame,
    createGame,
    expectNoAnimation,
    expectNoSidewaysScroll,
    failOnPageErrors,
    map,
    measureAtRest,
    openScenario,
    playInitialAuctionsByHand,
    table
} from './table.js'
import { finishedPosition, openPosition } from './scenario.js'

failOnPageErrors()

for (const width of [640, 744]) {
    test(`at ${width} px a band too long for one line wraps, its right-hand figure whole inside it`, async ({
        page
    }) => {
        await page.setViewportSize({ width, height: 900 })
        await openScenario(page, 'Shared win')
        const band = actionArea(page).getByTestId('band')
        await expect(band).toContainText(/share the win/)
        const fit = await band.evaluate((element) => {
            const box = element.getBoundingClientRect()
            return [...element.children].map((child) => {
                const part = child.getBoundingClientRect()
                return {
                    text: child.textContent,
                    inside: part.left >= box.left - 0.5 && part.right <= box.right + 0.5,
                    whole: child.scrollWidth <= child.clientWidth
                }
            })
        })
        expect(fit.every((part) => part.inside && part.whole)).toBe(true)
        expect(fit.map((part) => part.text)).toContain('Game over after round 8')
    })
}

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

    test('keeps the map frame at least 520 px under the end panel with its tiebreak line', async ({
        page
    }) => {
        await openPosition(
            page,
            finishedPosition({ dana: 71, rhys: 40, ann: 71, tovah: 30 }, (state) => {
                state.railroad(RailroadId.KATY).shares = { dana: 1, rhys: 1 }
            })
        )
        await expect(actionArea(page).locator('.tiebreak')).toBeVisible()
        const frame = await boardFrame(page).boundingBox()
        expect(frame?.height ?? 0).toBeGreaterThanOrEqual(520)
        await expectNoSidewaysScroll(page)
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

// Nothing in the game column or the sidebar is wider than it, and the page does not scroll
// sideways, measured with the table scroller at rest. From 640 to 655 px the platform's own sidebar
// and game column, 320 px each with the row's padding, are 656 px wide, so its table scroller
// pages up to 16 px between them; a press on a tab shows the whole sidebar.
async function expectColumnsFit(page: Page) {
    await measureAtRest(page)
    const overflow = await table(page).evaluate((root) =>
        ['.side-column', '.game-column'].map((selector) => {
            const column = root.querySelector(selector)
            return column ? column.scrollWidth - column.clientWidth : -1
        })
    )
    expect(overflow).toEqual([0, 0])
    const pageOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    )
    expect(pageOverflow).toBe(0)
}

for (const width of [744, 640]) {
    test(`fits the Players and History tabs and the end panel at ${width} px, nothing scrolling sideways`, async ({
        page
    }) => {
        await page.setViewportSize({ width, height: 900 })
        await openPosition(page, finishedPosition({ dana: 92, rhys: 53, ann: 55, tovah: 68 }))
        await expect(actionArea(page).getByTestId('game-end')).toBeVisible()
        await expectNoSidewaysScroll(page)
        for (const tab of ['Players', 'History']) {
            await table(page).getByRole('tab', { name: tab }).click()
            await expectColumnsFit(page)
        }
    })
}
