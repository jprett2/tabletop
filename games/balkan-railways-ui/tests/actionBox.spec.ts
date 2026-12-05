import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    createGame,
    expectNoSidewaysScroll,
    failOnPageErrors,
    map,
    press,
    table
} from './table.js'

failOnPageErrors()

// Zajecar and Nis, two cities side by side near the board's middle, in view at a phone's rest;
// Ljubljana's card.
const ZAJECAR = 'hex.7-23'
const NIS = 'hex.8-22'
const LJUBLJANA = 'hex.3-3'

function ring(page: Page, hexId: string) {
    return map(page).locator(`g.pick[data-pick="${hexId}"] polygon.hit`)
}

function button(page: Page, name: string) {
    return actionArea(page).getByRole('button', { name, exact: true })
}

test('choosing an action greys the locomotive’s box and starts at the left', async ({ page }) => {
    await createGame(page)
    await expect(actionArea(page).getByText('Choose an action')).toBeVisible()
    await expect(actionArea(page).getByText('Cash $0 · Income $0 · 0 loans')).toBeVisible()
    for (const name of ['Start', 'Merge', 'Purchase']) {
        await expect(button(page, name)).toBeEnabled()
    }
    await expect(button(page, 'Expand')).toBeDisabled()
    const first = await button(page, 'Start').boundingBox()
    const box = await actionArea(page).boundingBox()
    expect((first?.x ?? 0) - (box?.x ?? 0)).toBeLessThan(24)
    await expectNoSidewaysScroll(page)
})

test('a Start stages cubes ring by ring, greys Build with a short label until it may be built, and builds', async ({
    page
}) => {
    await createGame(page)
    await press(page, button(page, 'Start'))
    await expect(actionArea(page).getByText('Start · choose a ringed hex')).toBeVisible()
    await expect(actionArea(page).getByText('Cash $0 · Build limit 3')).toBeVisible()
    await expect(actionArea(page).getByRole('button')).toHaveText(['Build nothing'])

    await press(page, ring(page, ZAJECAR))
    await expect(actionArea(page).getByText('Start · 1 of 3 cubes · $3')).toBeVisible()
    await expect(button(page, 'Build 1: $3')).toBeDisabled()
    await expect(actionArea(page).getByText('Needs two cities')).toBeVisible()
    await expect(table(page).getByRole('button', { name: 'Undo' })).toBeVisible()

    await press(page, ring(page, NIS))
    await expect(actionArea(page).getByText('Start · 2 of 3 cubes · $7')).toBeVisible()
    await expect(actionArea(page).getByText('Cash $0 · loans +2 · Income +$5')).toBeVisible()
    await expect(button(page, 'Build 2: $7')).toBeEnabled()
    await expect(actionArea(page).getByText('Choose a ringed hex')).toBeVisible()
    await expectNoSidewaysScroll(page)

    await press(page, table(page).getByRole('button', { name: 'Undo' }))
    await expect(button(page, 'Build 1: $3')).toBeDisabled()
    await press(page, ring(page, NIS))
    await press(page, button(page, 'Build 2: $7'))

    await expect(actionArea(page).getByText('Pay off a loan?')).toBeVisible()
    await expect(
        actionArea(page).getByText('Income +$5 · interest −$2 · cash $6 · 2 loans')
    ).toBeVisible()
    await expect(actionArea(page).getByRole('button')).toHaveText(['Pay off a loan: $6', 'Not now'])
    await press(page, button(page, 'Not now'))
    await expect(actionArea(page).getByText('Choose an action')).toBeVisible()
})

test('Merge with fewer than two railways shows no rings, a short reason and only Build nothing', async ({
    page
}) => {
    await createGame(page)
    await press(page, button(page, 'Merge'))
    await expect(actionArea(page).getByText('Merge · Needs two railways')).toBeVisible()
    await expect(actionArea(page).getByRole('button')).toHaveText(['Build nothing'])
    await expect(map(page).locator('g.pick')).toHaveCount(0)
    await press(page, button(page, 'Build nothing'))
    await expect(actionArea(page).getByText('Choose an action')).toBeVisible()
})

test('Purchase rings the cards’ cities, with the cards as gold buttons on a phone, and buys one', async ({
    page,
    isMobile
}) => {
    await createGame(page)
    await press(page, button(page, 'Purchase'))
    await expect(actionArea(page).getByText('Purchase a Business Interest')).toBeVisible()
    await expect(ring(page, LJUBLJANA)).toBeAttached()
    if (isMobile) {
        await expect(actionArea(page).getByRole('button', { name: 'Ljubljana $4' })).toBeVisible()
        const card = await actionArea(page)
            .getByRole('button', { name: 'Ljubljana $4' })
            .boundingBox()
        expect(card?.height ?? 0).toBeGreaterThanOrEqual(34)
        await expect(actionArea(page).getByText('Choose a gold card or ringed hex')).toHaveCount(0)
        await expectNoSidewaysScroll(page)
        await press(page, actionArea(page).getByRole('button', { name: 'Ljubljana $4' }))
    } else {
        await expect(actionArea(page).getByText('Choose a gold card or ringed hex')).toBeVisible()
        await expect(actionArea(page).getByRole('button', { name: 'Ljubljana $4' })).toHaveCount(0)
        await press(page, ring(page, LJUBLJANA))
    }
    await expect(actionArea(page).getByText('Choose an action')).toBeVisible()
})

test('every own control in the action box is at least 34 px tall on a phone', async ({
    page,
    isMobile
}) => {
    test.skip(!isMobile, 'phone only')
    await createGame(page)
    for (const name of ['Start', 'Merge', 'Purchase']) {
        expect((await button(page, name).boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(34)
    }
    await press(page, button(page, 'Start'))
    await press(page, ring(page, ZAJECAR))
    expect(
        (await table(page).getByRole('button', { name: 'Undo' }).boundingBox())?.height ?? 0
    ).toBeGreaterThanOrEqual(34)
    expect((await button(page, 'Build nothing').boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(
        34
    )
})
