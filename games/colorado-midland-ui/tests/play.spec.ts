import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    createGame,
    expectNoRulesText,
    failOnPageErrors,
    map,
    press,
    session,
    settle,
    table
} from './table.js'

failOnPageErrors()

// A ringed hex wholly inside the map's frame, nearest its centre, once the zoom has settled.
async function pickInFrame(page: Page): Promise<number> {
    return map(page).evaluate((svg) => {
        const frame = svg.closest('.board-frame')?.getBoundingClientRect()
        if (!frame) return -1
        const centre = { x: frame.x + frame.width / 2, y: frame.y + frame.height / 2 }
        let best = -1
        let distance = Infinity
        svg.querySelectorAll('g.pick polygon.hit').forEach((hex, index) => {
            const box = hex.getBoundingClientRect()
            const inside =
                box.left >= frame.left &&
                box.right <= frame.right &&
                box.top >= frame.top &&
                box.bottom <= frame.bottom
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
}

// The seat on the clock builds: a ringed hex at a time until the Build ends, answering a takeover
// with "No takeover" and finishing when nothing fits.
async function buildByHand(page: Page) {
    await press(page, actionArea(page).getByRole('button', { name: 'Build track', exact: true }))
    while (await session(page, (s) => s.building)) {
        const area = actionArea(page)
        if (await session(page, (s) => s.takeover !== undefined)) {
            await press(page, area.getByRole('button', { name: 'No takeover', exact: true }))
            continue
        }
        if (await session(page, (s) => s.nothingFits)) {
            await press(page, area.getByRole('button', { name: 'Finish build', exact: true }))
            continue
        }
        await expect(map(page).locator('g.pick').first()).toBeAttached()
        await expect.poll(() => pickInFrame(page)).toBeGreaterThanOrEqual(0)
        const hex = map(page)
            .locator('g.pick polygon.hit')
            .nth(await pickInFrame(page))
        await expect(hex).toBeInViewport({ ratio: 1 })
        await hex.click()
        await settle(page)
        // Where several railroads may enter, the popup asks which: the first is taken.
        const popup = page.locator('[data-railroad-choice]')
        if (await popup.count()) {
            await popup.getByRole('button').first().click()
            await settle(page)
        }
    }
}

// The seat on the clock shuts down its first mine and places the first district offered for it.
async function shutDownByHand(page: Page) {
    const area = actionArea(page)
    await press(page, area.getByRole('button', { name: 'Shut down a mine', exact: true }))
    await press(page, area.getByRole('button').first())
    if (await session(page, (s) => s.replacementChoices.length > 0)) {
        await press(page, area.getByRole('button').first())
    }
}

// Every claim the step asks for, each the first district offered.
async function placeClaimsByHand(page: Page) {
    while (await session(page, (s) => s.placingClaim)) {
        await press(page, actionArea(page).getByRole('button').first())
    }
}

test('a hotseat game of four plays through setup and its first round’s end, by the buttons and the map', async ({
    page
}) => {
    test.setTimeout(180_000)
    await createGame(page, ['Dana', 'Rhys', 'Ann', 'Tovah'])
    await expect(actionArea(page).locator('.band')).toHaveText('Choose the first railroad')
    await press(page, actionArea(page).getByRole('button', { name: 'Blue', exact: true }))
    await placeClaimsByHand(page)
    await expect(table(page).getByText('Round 1 ·')).toBeVisible()

    // Round 1: the First Player builds, the others shut a mine down; then the round ends.
    await buildByHand(page)
    for (let turn = 1; turn < 4; turn++) {
        await expect(actionArea(page).locator('.band')).toHaveText('Choose an action')
        await shutDownByHand(page)
    }
    await expect(table(page).getByLabel('Replacement order')).toBeVisible()
    await expect(table(page).getByLabel('Closed this round')).toBeVisible()
    await placeClaimsByHand(page)

    // Round 2 opens with the next First Player choosing an action.
    await expect(actionArea(page).locator('.band')).toHaveText('Choose an action')
    await expect(table(page).getByText(/^Round 2 ·/)).toBeVisible()
    const round = await session(page, (s) => s.historyRounds.map((one) => one.title))
    expect(round).toEqual(['Setup', 'Round 1', 'Round 2'])
    const historyTab = page.getByRole('tab', { name: 'History' })
    await historyTab.click()
    const history = page.getByRole('region', { name: 'History' })
    await expect(history.getByRole('button', { name: /Round 1/ })).toBeVisible()
    await expect(history.getByText(/^Mines scored: /)).toBeVisible()
    await expect(history.getByText(/^Closed: /)).toBeVisible()
    await expect(history.getByText(/takes the Locomotive$/)).toBeVisible()
    await expectNoRulesText(page)
})
