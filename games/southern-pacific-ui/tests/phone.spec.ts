import { expect, test, type Page } from '@playwright/test'
import {
    SEATS,
    actionBox,
    band,
    payFiveHolders,
    playInitialAuctions,
    shot,
    stageOffer,
    startHotseat
} from './harness.js'

const PHONE = {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true
}

// Five seats, one with a 16-letter name.
const LONG_NAME = 'Rhys Vandersloot'
const SEAT_NAMES = SEATS.map((name) => (name === 'Rhys' ? LONG_NAME : name))

// Nothing on the page, or in the game column, scrolls sideways.
async function expectNoSidewaysScroll(page: Page) {
    const overflow = await page.evaluate(() => {
        const column = document.querySelector('.game-column')
        return {
            page: document.documentElement.scrollWidth - window.innerWidth,
            column: column ? column.scrollWidth - column.clientWidth : 0
        }
    })
    expect(overflow).toEqual({ page: 0, column: 0 })
}

// The title's own controls (Undo, and the action box's buttons and fields) under 34 px tall.
async function shortControls(page: Page, step: string): Promise<string[]> {
    return page
        .locator('.sp-table .header button, .sp-table .action-box :is(button, input)')
        .evaluateAll(
            (controls, step) =>
                controls.flatMap((control) => {
                    const box = control.getBoundingClientRect()
                    if (box.width === 0 || box.height >= 34 - 0.5) return []
                    const name =
                        control.getAttribute('aria-label') ??
                        control.textContent?.replace(/\s+/g, ' ').trim()
                    return [`${step}: ${name} ${Math.round(box.height)} px`]
                }),
            step
        )
}

// How many lines the action box's row takes: its controls and figures grouped by their tops.
async function rowLines(page: Page): Promise<number> {
    return actionBox(page)
        .locator('.row')
        .evaluate((row) => {
            const tops = [...row.querySelectorAll('button, input, .payout, .kept')]
                .map((element) => element.getBoundingClientRect())
                .filter((box) => box.width > 0)
                .map((box) => box.top)
                .toSorted((a, b) => a - b)
            return tops.filter((top, i) => i === 0 || top - (tops[i - 1] ?? top) > 12).length
        })
}

// The game column as it opens: the header, the action box, the map and the status line all on
// screen, the map at least 300 px tall, every control at least 34 px, nothing sideways.
async function expectColumnOnScreen(page: Page, step: string) {
    await expectNoSidewaysScroll(page)
    for (const part of ['.sp-table .header', '.action-box', '.board-frame', '.status-line']) {
        await expect(page.locator(part).first(), `${step}: ${part}`).toBeInViewport({ ratio: 1 })
    }
    const frame = await page.locator('.board-frame').boundingBox()
    expect(frame?.height ?? 0).toBeGreaterThanOrEqual(300)
    expect(await shortControls(page, step)).toEqual([])
    const overflow = await actionBox(page).evaluate((el) => el.scrollHeight - el.clientHeight)
    expect(overflow, `${step}: the action box cuts nothing off`).toBeLessThanOrEqual(0)
}

// A finger's swipe across the page at height y: most of a page, quickly; then the pages glide
// to rest.
async function swipe(page: Page, y: number, distance: number) {
    const cdp = await page.context().newCDPSession(page)
    const width = page.viewportSize()?.width ?? 390
    const from = distance > 0 ? 10 : width - 10
    await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: from, y }]
    })
    for (let step = 1; step <= 20; step++) {
        await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x: from + (distance * step) / 20, y }]
        })
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await cdp.detach()
    const scroller = page.locator('.table-scroller')
    let last = -1
    await expect
        .poll(async () => {
            await page.waitForTimeout(150)
            const now = await scroller.evaluate((element) => element.scrollLeft)
            const still = now === last
            last = now
            return still
        })
        .toBe(true)
}

test.describe('on a 390 × 844 phone', () => {
    test.use(PHONE)

    test('a round from the auctions to dividends paying five holders plays in the game column, all of it on screen', async ({
        page
    }) => {
        test.setTimeout(120_000)
        await startHotseat(page, 5, SEAT_NAMES)
        await expectColumnOnScreen(page, 'initial auction')

        await playInitialAuctions(page)
        await expect(band(page)).toContainText('Offer stock')
        await expectColumnOnScreen(page, 'offer stock')

        await actionBox(page).getByRole('button', { name: 'Skip', exact: true }).click()
        await expect(band(page)).toContainText('Build or buy track')
        await expectColumnOnScreen(page, 'building')

        // A sale's rows, an offer then a counter, each on two lines at most.
        await stageOffer(page)
        await expectColumnOnScreen(page, 'an offer to make')
        await actionBox(page)
            .getByRole('button', { name: /^Offer \$/ })
            .click()
        await expect(actionBox(page).getByRole('button', { name: 'Decline' })).toBeVisible()
        await expectColumnOnScreen(page, 'an offer to answer')
        expect(await rowLines(page)).toBeLessThanOrEqual(2)
        await actionBox(page)
            .getByRole('button', { name: /^Counter \$/ })
            .click()
        await expect(actionBox(page).getByRole('button', { name: 'Withdraw' })).toBeVisible()
        await expectColumnOnScreen(page, 'a counter to answer')
        expect(await rowLines(page)).toBeLessThanOrEqual(2)
        await actionBox(page).getByRole('button', { name: 'Withdraw', exact: true }).click()
        await expect(band(page)).toContainText('Build or buy track')

        await actionBox(page).getByRole('button', { name: 'Done', exact: true }).click()
        await expect(band(page)).toContainText('Pay dividends')
        await expectColumnOnScreen(page, 'dividends')

        // The longest row: the same dividends paying all five seats, on two lines.
        await payFiveHolders(page, 'SP')
        await expectColumnOnScreen(page, 'dividends paying five holders')
        expect(await rowLines(page)).toBe(2)
    })

    test('the railroads are a swipe to the end, and the Players and History tabs a swipe to the start', async ({
        page
    }) => {
        await startHotseat(page, 4)
        const column = page.locator('.game-column')
        const players = page.getByRole('tab', { name: 'Players' })
        const railroads = page.locator('.railroads-pane')
        await expect(column).toBeInViewport({ ratio: 1 })
        await expect(players).not.toBeInViewport()
        await expect(railroads).not.toBeInViewport({ ratio: 0.2 })
        // The game column keeps about 90 vw, each neighbour peeking in beside it.
        const width = (await column.boundingBox())?.width ?? 0
        expect(width).toBeGreaterThan(0.85 * 390)
        expect(width).toBeLessThan(0.95 * 390)

        const y = ((await page.locator('.sp-table .header').boundingBox())?.y ?? 300) + 10
        await swipe(page, y, -300)
        await expect(railroads.getByRole('heading', { name: 'Railroads' })).toBeInViewport()
        await expect(railroads.locator('article.card')).toHaveCount(6)
        await expect(railroads.locator('article.card').first()).toBeInViewport({ ratio: 1 })
        await expect(column).not.toBeInViewport({ ratio: 0.5 })

        await swipe(page, y, 300)
        await expect(column).toBeInViewport({ ratio: 1 })
        await swipe(page, y, 300)
        await expect(players).toBeInViewport()
        await expect(page.locator('.sp-table .players .name', { hasText: 'Rhys' })).toBeInViewport()
        await page.getByRole('tab', { name: 'History' }).click()
        await expect(page.locator('.history')).toBeInViewport()
    })

    test('the map frame is a plain clipped area: no line round it, an 8 px radius, 6 px from the column’s edges', async ({
        page
    }) => {
        await startHotseat(page, 4)
        const frame = page.locator('.board-frame')
        const look = await frame.evaluate((element) => {
            const style = getComputedStyle(element)
            const box = element.getBoundingClientRect()
            const column = element.closest('.table-column')?.getBoundingClientRect()
            return {
                border: style.borderTopWidth,
                outline: style.outlineStyle,
                shadow: style.boxShadow,
                radius: style.borderTopLeftRadius,
                overflow: style.overflow,
                left: column ? Math.round(box.left - column.left) : -1,
                right: column ? Math.round(column.right - box.right) : -1
            }
        })
        expect(look).toEqual({
            border: '0px',
            outline: 'none',
            shadow: 'none',
            radius: '8px',
            overflow: 'hidden',
            left: 6,
            right: 6
        })
    })

    test('the map is drawn as one surface at its displayed size', async ({ page }) => {
        await startHotseat(page, 4)
        await expect(page.locator('svg.board')).toHaveCount(1)
        // At rest the wrapper lays the map out at the scale it shows, so no transform scales it.
        await expect
            .poll(() =>
                page.locator('svg.board').evaluate((svg) => {
                    let scale = 1
                    for (let node = svg.parentElement; node; node = node.parentElement) {
                        const transform = getComputedStyle(node).transform
                        if (transform !== 'none') scale *= new DOMMatrix(transform).a
                        if (node.matches('.board-frame')) break
                    }
                    return Math.abs(scale - 1) < 0.02
                })
            )
            .toBe(true)
    })
})

// A long name stays on one line, cut short with an ellipsis, and keeps the whole name as its text.
for (const width of [390, 375]) {
    test.describe(`a 16-letter name at ${width} px`, () => {
        test.use({ ...PHONE, viewport: { width, height: 812 } })

        test('stays on one line in the Players tab, cut short with an ellipsis, the whole name its text', async ({
            page
        }) => {
            await startHotseat(page, 5, SEAT_NAMES)
            const name = page.locator('.sp-table .players .name', { hasText: LONG_NAME })
            await name.scrollIntoViewIfNeeded()
            const look = await name.evaluate((element) => {
                const style = getComputedStyle(element)
                return {
                    text: element.textContent,
                    cut: element.scrollWidth > element.clientWidth,
                    ellipsis: style.textOverflow,
                    wrap: style.whiteSpace,
                    lines: Math.round(
                        element.getBoundingClientRect().height / parseFloat(style.lineHeight)
                    )
                }
            })
            expect(look).toEqual({
                text: LONG_NAME,
                cut: look.cut,
                ellipsis: 'ellipsis',
                wrap: 'nowrap',
                lines: 1
            })
            await expectNoSidewaysScroll(page)
        })
    })
}

// No width scrolls sideways, from the auctions through a counter to dividends paying five holders.
for (const [width, height] of [
    [1880, 1000],
    [1280, 900],
    [744, 900],
    [640, 900],
    [390, 844],
    [375, 812]
]) {
    test.describe(`at ${width} px`, () => {
        test.use(
            width < 640
                ? { ...PHONE, viewport: { width, height } }
                : { viewport: { width, height } }
        )

        test('nothing scrolls sideways from the auctions through a counter to dividends paying five holders', async ({
            page
        }) => {
            test.setTimeout(120_000)
            await startHotseat(page, 5, SEAT_NAMES)
            await expectNoSidewaysScroll(page)
            await shot(page, 'initial-auction')
            await playInitialAuctions(page)
            await expectNoSidewaysScroll(page)
            await shot(page, 'offer-stock')
            await actionBox(page).getByRole('button', { name: 'Skip', exact: true }).click()
            await expect(band(page)).toContainText('Build or buy track')
            await stageOffer(page)
            await actionBox(page)
                .getByRole('button', { name: /^Offer \$/ })
                .click()
            await actionBox(page)
                .getByRole('button', { name: /^Counter \$/ })
                .click()
            await expect(actionBox(page).getByRole('button', { name: 'Withdraw' })).toBeVisible()
            await expectNoSidewaysScroll(page)
            await shot(page, 'counter')
            if (width < 640) expect(await rowLines(page)).toBeLessThanOrEqual(2)
            await actionBox(page).getByRole('button', { name: 'Withdraw', exact: true }).click()
            await actionBox(page).getByRole('button', { name: 'Done', exact: true }).click()
            await expect(band(page)).toContainText('Pay dividends')
            await payFiveHolders(page, 'SP')
            await expectNoSidewaysScroll(page)
            await shot(page, 'dividends-five')
            if (width < 640) expect(await rowLines(page)).toBeLessThanOrEqual(2)
        })
    })
}
