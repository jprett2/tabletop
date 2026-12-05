import { expect, test, type Page } from '@playwright/test'
import { failOnPageErrors, openScenario, table } from './table.js'

failOnPageErrors()

// The game column at a width: its own sideways overflow, and its elements that pass the window's
// right edge; the map inside its clipped frame pans and is not counted, the frame is. The
// harness's own top bar is outside the title and is not measured.
async function columnOverflow(page: Page) {
    return page.evaluate(() => {
        const column = document.querySelector('[data-game-ui="gulf-mobile-ohio"] .column')
        if (!column) return { column: -1, outside: ['no game column'] }
        const right = window.innerWidth + 0.5
        return {
            column: column.scrollWidth - column.clientWidth,
            outside: [column, ...column.querySelectorAll('*')]
                .filter((element) => {
                    const box = element.getBoundingClientRect()
                    const panned =
                        element.closest('.board-frame') !== null &&
                        !element.classList.contains('board-frame')
                    return !panned && box.width > 0 && box.right > right
                })
                .map((element) => `${element.tagName}.${String(element.className).slice(0, 40)}`)
        }
    })
}

// Each width the table must fit: a wide screen, a laptop, the band where the sidebar sits beside
// a narrow game column, and two phones. Where the railroad cards and the status block sit is
// decided by the width alone.
const WIDTHS = [
    { width: 1880, height: 1000, cards: 'pane', status: 'beside' },
    { width: 1280, height: 900, cards: 'row', status: 'beside' },
    { width: 744, height: 1000, cards: 'row', status: 'beside' },
    { width: 640, height: 900, cards: 'row', status: 'beside' },
    { width: 390, height: 844, cards: 'pane', status: 'pane' },
    { width: 375, height: 812, cards: 'pane', status: 'pane' }
] as const

for (const { width, height, cards, status } of WIDTHS) {
    test(`fits ${width} px with no sideways scroll, the cards in the ${cards} and the status block ${status === 'pane' ? 'in the pane' : 'beside the map'}`, async ({
        page,
        isMobile
    }) => {
        test.skip(isMobile, 'each width is set here, on the desktop project')
        await page.setViewportSize({ width, height })
        await openScenario(page, 'Colour choice')
        expect(await columnOverflow(page)).toEqual({ column: 0, outside: [] })
        const column = table(page).locator('.column')
        const endPane = table(page).locator('.end-pane')
        if (cards === 'pane') {
            await expect(endPane.getByRole('region', { name: 'Railroads' })).toHaveCount(1)
            await expect(column.getByRole('region', { name: 'Railroads' })).toHaveCount(0)
        } else {
            await expect(endPane).toHaveCount(0)
            await expect(column.getByRole('region', { name: 'Railroads' })).toHaveCount(1)
        }
        if (status === 'pane') {
            await expect(endPane.locator('.status')).toHaveCount(1)
            await expect(column.locator('.status-line')).toBeVisible()
            await expect(column.locator('.board-frame')).toHaveCSS('height', '572px')
        } else {
            await expect(column.locator('.side .status')).toBeVisible()
            await expect(column.locator('.status-line')).toHaveCount(0)
        }
    })
}
