import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    boardFrame,
    createGame,
    expectNoSidewaysScroll,
    failOnPageErrors,
    table
} from './table.js'

failOnPageErrors()

test.skip(({ isMobile }) => !isMobile, 'phone only')

// The table's columns scroller, paged one column a swipe.
function scroller(page: Page) {
    return table(page).locator('.table-scroller').first()
}

test('the column holds the action box, the map and the one strip under it, nothing sideways', async ({
    page
}) => {
    await createGame(page)
    const box = await actionArea(page).boundingBox()
    const frame = await boardFrame(page).boundingBox()
    const strip = table(page).locator('.column [data-phone-strip]')
    await expect(strip).toBeAttached()
    const line = await strip.boundingBox()
    expect(box && frame && box.y + box.height <= frame.y).toBe(true)
    expect(frame && line && frame.y + frame.height <= line.y).toBe(true)
    expect(line?.height).toBe(32)
    await expect(strip).toContainText('Limit 3')
    await expect(strip.locator('[data-strip-space="expand"] [data-seat-chip]')).toHaveCount(4)
    await expectNoSidewaysScroll(page)
})

test('the map’s height comes from the platform’s layout and its frame is a plain clipped area with no ring', async ({
    page
}) => {
    await createGame(page)
    const style = await boardFrame(page).evaluate((frame) => {
        const css = getComputedStyle(frame)
        return {
            radius: css.borderTopLeftRadius,
            outline: css.outlineStyle,
            border: css.borderTopWidth,
            shadow: css.boxShadow,
            overflow: css.overflow
        }
    })
    expect(style).toEqual({
        radius: '8px',
        outline: 'none',
        border: '0px',
        shadow: 'none',
        overflow: 'hidden'
    })
    const height = (await boardFrame(page).boundingBox())?.height ?? 0
    const shell = await page.evaluate(() => {
        const layout = document.querySelector<HTMLElement>('[style*="--app-shell-height"]')
        return layout ? layout.getBoundingClientRect().top : 0
    })
    expect(height).toBeGreaterThan(300)
    expect(height).toBeLessThanOrEqual(844 - shell)
})

test('the four choices wrap inside the box, and every own control is at least 34 px tall', async ({
    page
}) => {
    await createGame(page)
    const choices = actionArea(page).locator('button.choice')
    await expect(choices).toHaveCount(4)
    const heights = await choices.evaluateAll((all) =>
        all.map((button) => button.getBoundingClientRect().height)
    )
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(34)
    const look = table(page).getByRole('button', { name: /^Board look/ })
    expect((await look.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(34)
})

test('the right pane is a swipe away: the turn and seats, the Actions and Build limit panels, then the cards', async ({
    page
}) => {
    await createGame(page)
    const pane = table(page).locator('.end-column [data-side-column]')
    await scroller(page).evaluate((element) =>
        element.scrollTo({ left: element.scrollWidth, behavior: 'instant' })
    )
    await expect(pane.locator('[data-turn-order]')).toBeInViewport()
    const actions = await pane.locator('[data-actions]').boundingBox()
    const firstCard = await pane.locator('[data-card]').first().boundingBox()
    expect(actions && firstCard && actions.y + actions.height <= firstCard.y).toBe(true)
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
    await expect(name).toHaveText(long)
})
