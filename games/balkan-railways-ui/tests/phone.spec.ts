import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    boardFrame,
    createGame,
    expectNoSidewaysScroll,
    failOnPageErrors,
    map,
    table
} from './table.js'

failOnPageErrors()

test.skip(({ isMobile }) => !isMobile, 'phone only')

// The table's columns scroller, paged one column a swipe.
function scroller(page: Page) {
    return table(page).locator('.table-scroller').first()
}

test('the column holds the action box, the map at 520 px and the status block, nothing sideways', async ({
    page
}) => {
    await createGame(page)
    const box = await actionArea(page).boundingBox()
    const frame = await boardFrame(page).boundingBox()
    const status = table(page).locator('.column [data-status-block]')
    await expect(status).toBeVisible()
    const block = await status.boundingBox()
    expect(frame?.height).toBe(520)
    expect(box && frame && box.y + box.height <= frame.y).toBe(true)
    expect(frame && block && frame.y + frame.height <= block.y).toBe(true)
    await expect(status.locator('[data-cubes-left]')).toHaveCount(4)
    await expect(status.locator('[data-cubes-left] [role="img"]')).toHaveCount(4)
    await expect(status.locator('[data-cubes-left].acting')).toHaveCount(1)
    await expectNoSidewaysScroll(page)
})

test('the map’s frame is a plain clipped area with 8 px corners and no ring', async ({ page }) => {
    await createGame(page)
    const style = await boardFrame(page).evaluate((frame) => {
        const css = getComputedStyle(frame)
        return {
            radius: css.borderTopLeftRadius,
            overflow: css.overflow,
            border: css.borderTopWidth,
            outline: css.outlineStyle,
            shadow: css.boxShadow
        }
    })
    expect(style).toEqual({
        radius: '8px',
        overflow: 'hidden',
        border: '0px',
        outline: 'none',
        shadow: 'none'
    })
})

test('the four choices share one row, and every own control is at least 34 px tall', async ({
    page
}) => {
    await createGame(page)
    const choices = actionArea(page).locator('button.choice')
    await expect(choices).toHaveCount(4)
    const tops = await choices.evaluateAll((all) =>
        all.map((button) => Math.round(button.getBoundingClientRect().top))
    )
    expect(new Set(tops).size).toBe(1)
    // The title's own: the action box, Undo, the board look button and the cards; the platform's
    // zoom, tabs and history controls are left as it draws them.
    const own = table(page).locator(
        '.column .action-area button, .column .header button, button[aria-label^="Board look"], .end-column [data-card]'
    )
    const heights = await own.evaluateAll((all) =>
        all.map((button) => button.getBoundingClientRect().height)
    )
    expect(heights.length).toBeGreaterThan(20)
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(34)
})

test('the right pane is a swipe away: the margin panel at its top, then the cards in two columns', async ({
    page
}) => {
    await createGame(page)
    await expect(map(page).locator('[data-margin-panel]')).toHaveCount(0)
    const pane = table(page).locator('.end-column')
    const panel = pane.locator('[data-pane-margin-panel]')
    await expect(panel.getByRole('group', { name: 'Expand', exact: true })).toBeAttached()
    await scroller(page).evaluate((element) =>
        element.scrollTo({ left: element.scrollWidth, behavior: 'instant' })
    )
    await expect(panel).toBeInViewport()
    const panelBox = await panel.boundingBox()
    const firstCard = await pane.locator('[data-card]').first().boundingBox()
    expect(panelBox && firstCard && panelBox.y + panelBox.height <= firstCard.y).toBe(true)
    const lefts = await pane
        .locator('[data-card]')
        .evaluateAll((all) => all.map((card) => Math.round(card.getBoundingClientRect().left)))
    expect(new Set(lefts).size).toBe(2)
})

test('a sixteen-letter name with five seats stays on one line, cut, with its whole name kept', async ({
    page
}) => {
    const long = 'Tovahmarguerites'
    await createGame(page, ['Dana', 'Rhys', 'Ann', long, 'Imre'])
    await expectNoSidewaysScroll(page)
    await scroller(page).evaluate((element) => element.scrollTo({ left: 0, behavior: 'instant' }))
    const card = table(page).locator('[data-players-panel] li').filter({ hasText: long })
    await expect(card).toHaveCount(1)
    const name = card.locator('.name')
    const fit = await name.evaluate((element) => {
        const css = getComputedStyle(element)
        return {
            oneLine: element.getBoundingClientRect().height < parseFloat(css.fontSize) * 1.8,
            wrap: css.whiteSpace,
            cut: css.textOverflow,
            inside: element.scrollWidth <= element.clientWidth || css.overflow === 'hidden'
        }
    })
    expect(fit).toEqual({ oneLine: true, wrap: 'nowrap', cut: 'ellipsis', inside: true })
    await expect(card.getByRole('img', { name: long })).toBeAttached()
    await expect(name).toHaveText(long)
})
