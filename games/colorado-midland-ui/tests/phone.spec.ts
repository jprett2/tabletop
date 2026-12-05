import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    createGame,
    expectNoSidewaysScroll,
    failOnPageErrors,
    map,
    press,
    session,
    settle,
    table
} from './table.js'

failOnPageErrors()

test.skip(({ isMobile }) => !isMobile, 'phone only')

// Every button of the action row: scrolled to, it is whole on screen and a finger's height.
async function expectEveryChoiceReachable(page: Page) {
    const buttons = actionArea(page).getByRole('button')
    const count = await buttons.count()
    expect(count).toBeGreaterThan(0)
    for (let index = 0; index < count; index++) {
        const button = buttons.nth(index)
        await button.scrollIntoViewIfNeeded()
        await expect(button).toBeInViewport({ ratio: 1 })
        expect((await button.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(34)
    }
}

// The columns' own scroller, which pages between the sidebar, the game column and the pane.
async function scrollColumns(page: Page, to: 'start' | 'end') {
    await page.evaluate((side) => {
        const scroller = document.querySelector('.table-scroller')
        scroller?.scrollTo({
            left: side === 'start' ? 0 : scroller.scrollWidth,
            behavior: 'instant'
        })
    }, to)
}

test('at 390 × 844 setup, the action choice and a Build scroll nothing sideways, and every choice is in reach', async ({
    page
}) => {
    await createGame(page)
    await expectNoSidewaysScroll(page)
    await expectEveryChoiceReachable(page)
    await press(page, actionArea(page).getByRole('button', { name: 'Blue', exact: true }))
    while (await session(page, (s) => s.placingClaim)) {
        await expectNoSidewaysScroll(page)
        await expectEveryChoiceReachable(page)
        await press(page, actionArea(page).getByRole('button').first())
    }
    await expectNoSidewaysScroll(page)
    await expectEveryChoiceReachable(page)
    await press(page, actionArea(page).getByRole('button', { name: 'Build track', exact: true }))
    await expect(map(page).locator('g.pick').first()).toBeAttached()
    await expectNoSidewaysScroll(page)
})

test('the railroad cards are a swipe to the end, and the players and history a swipe to the start', async ({
    page
}) => {
    await createGame(page)
    const railroads = page.getByRole('region', { name: 'Railroads' })
    await scrollColumns(page, 'end')
    await expect(railroads.getByRole('heading', { name: 'Railroads' })).toBeInViewport()
    await expect(railroads.locator('.card')).toHaveCount(6)
    for (const card of await railroads.locator('.card').all()) {
        await expect(card).toBeInViewport({ ratio: 1 })
    }
    await scrollColumns(page, 'start')
    const historyTab = page.getByRole('tab', { name: 'History' })
    await expect(historyTab).toBeInViewport()
    await historyTab.click()
    await expect(page.getByRole('region', { name: 'History' })).toBeVisible()
})

test('the map’s names show only once the map is zoomed in far enough to read them', async ({
    page
}) => {
    await createGame(page)
    await settle(page)
    const names = map(page).locator('text.name')
    await expect(names).toHaveCount(0)
    const zoomIn = table(page).getByRole('button', { name: 'Zoom in' })
    const hexWidth = () =>
        map(page)
            .locator('polygon')
            .first()
            .evaluate((hex) => hex.getBoundingClientRect().width)
    // The hex's width once the view has stopped moving.
    async function steadyWidth(): Promise<number> {
        let last = -1
        await expect
            .poll(
                async () => {
                    const now = await hexWidth()
                    const still = Math.abs(now - last) < 0.1
                    last = now
                    return still
                },
                { intervals: [250] }
            )
            .toBe(true)
        return last
    }
    // At rest a hex is drawn 37 px wide.
    expect(await steadyWidth()).toBeCloseTo(37, 0)
    for (let step = 0; step < 4; step++) {
        const before = await steadyWidth()
        await zoomIn.click()
        expect(await steadyWidth()).toBeGreaterThan(before + 1)
    }
    await expect.poll(() => names.count()).toBeGreaterThan(0)
    const smallest = await names.evaluateAll((texts) =>
        Math.min(...texts.map((text) => text.getBoundingClientRect().height))
    )
    expect(smallest).toBeGreaterThanOrEqual(8)
})

test('the Mine Track keeps every district and claim name whole on a phone', async ({ page }) => {
    await createGame(page)
    await press(page, actionArea(page).getByRole('button', { name: 'Blue', exact: true }))
    while (await session(page, (s) => s.placingClaim)) {
        await press(page, actionArea(page).getByRole('button').first())
    }
    const cut = await table(page)
        .getByRole('region', { name: 'Mine Track' })
        .locator('.district, .claim')
        .evaluateAll((names) =>
            names
                .filter((name) => name.scrollWidth > name.clientWidth)
                .map((name) => name.textContent)
        )
    expect(cut).toEqual([])
})
