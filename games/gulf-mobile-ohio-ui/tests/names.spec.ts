import { expect, test, type Locator } from '@playwright/test'
import {
    actionArea,
    expectNoSidewaysScroll,
    exposeSession,
    failOnPageErrors,
    map,
    press,
    settle,
    table
} from './table.js'

failOnPageErrors()

// A name as long as a seat's name runs: sixteen letters.
const LONG_NAME = 'Bartholomew-Rhys'

// How a name sits in its box: whole inside it, on one line, cut with an ellipsis if it ever ran
// over, and its title.
function nameFit(name: Locator) {
    return name.evaluate((element) => {
        const style = getComputedStyle(element)
        const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5
        return {
            fits: element.scrollWidth <= element.clientWidth,
            oneLine: element.getBoundingClientRect().height < lineHeight * 1.5,
            ellipsis: style.textOverflow === 'ellipsis' && style.whiteSpace === 'nowrap',
            title: element.getAttribute('title')
        }
    })
}

// UI standard 33 at 390 (the phone project) and 375 (set here on the desktop project): a game of
// five seats made through the create form, one seat with a sixteen-letter name. The Players tab
// keeps the name on one line with its full name as the title; the auction's token leaves the name
// out on a phone, as the contract has it, and says it in the token's accessible name; nothing
// scrolls sideways.
test('keeps a sixteen-letter name on one line on the Players tab and in the auction at phone widths', async ({
    page,
    isMobile
}) => {
    if (!isMobile) await page.setViewportSize({ width: 375, height: 812 })
    await exposeSession(page)
    await page.goto('/', { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'New game' }).click()
    await page.getByPlaceholder('choose a name for your game').fill('Gulf')
    await page.getByRole('button', { name: '5', exact: true }).click()
    const names = page.getByPlaceholder('player name')
    await expect(names).toHaveCount(5)
    for (const [index, seat] of [LONG_NAME, 'Ann', 'Tovah', 'Imre'].entries()) {
        await names.nth(index + 1).fill(seat)
    }
    await page.getByRole('button', { name: 'Create Game' }).click()
    await expect(map(page)).toBeVisible({ timeout: 30_000 })
    await settle(page)

    await table(page).getByText('Players', { exact: true }).first().click()
    const card = table(page).getByRole('region', { name: LONG_NAME, exact: true })
    await expect(card).toHaveCount(1)
    expect(await nameFit(card.locator('.name'))).toEqual({
        fits: true,
        oneLine: true,
        ellipsis: true,
        title: LONG_NAME
    })

    const area = actionArea(page)
    await press(page, area.getByRole('button', { name: /^Charter / }))
    await expect(area.locator('.band').first()).toHaveText(/^\s*Charter auction · /)
    const token = area.getByRole('listitem', { name: new RegExp(`^${LONG_NAME}, `) })
    await expect(token).toHaveCount(1)
    await expect(token.locator('.name')).toBeHidden()
    // At 375 the harness's own top bar overflows the window, so the page is measured by the title.
    await expectNoSidewaysScroll(page, { page: isMobile ? 'document' : 'title' })
})
