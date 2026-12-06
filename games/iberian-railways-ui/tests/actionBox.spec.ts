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

// The outer Madrid hex beside Toledo, and Toledo; Porto's card.
const MADRID_SOUTH = 'hex.9-17'
const TOLEDO = 'hex.10-16'

function ring(page: Page, hexId: string) {
    return map(page).locator(`polygon.target[data-pick="${hexId}"]`)
}

function button(page: Page, name: string) {
    return actionArea(page).getByRole('button', { name, exact: true })
}

function band(page: Page) {
    return actionArea(page).locator('.band .prompt')
}

test('choosing an action greys the marker’s space and starts at the left', async ({ page }) => {
    await createGame(page)
    await expect(band(page)).toHaveText('Choose an action')
    for (const name of ['Start', 'Merge', 'Purchase']) {
        await expect(button(page, name)).toBeEnabled()
    }
    await expect(button(page, 'Expand')).toBeDisabled()
    // Each choice is drawn as an outline: ink text in an ink edge on the panel, not a filled key.
    for (const name of ['Start', 'Merge', 'Purchase']) {
        const look = await button(page, name).evaluate((element) => {
            const style = getComputedStyle(element)
            return { text: style.color, edge: style.borderTopColor, fill: style.backgroundColor }
        })
        expect(look.text).toBe(look.edge)
        expect(look.fill).not.toBe(look.text)
    }
    await expect(table(page).getByRole('button', { name: 'Undo' })).toHaveCount(0)
    const first = await button(page, 'Start').boundingBox()
    const box = await actionArea(page).boundingBox()
    expect((first?.x ?? 0) - (box?.x ?? 0)).toBeLessThan(24)
    await expectNoSidewaysScroll(page)
})

test('a Start stages cubes ring by ring, greys Build as "Not complete" until it may be built, and builds', async ({
    page
}) => {
    await createGame(page)
    await press(page, button(page, 'Start'))
    await expect(band(page)).toHaveText('Start')
    await expect(button(page, 'Build')).toBeDisabled()
    await expect(actionArea(page).getByText('Choose a ringed hex')).toBeVisible()
    await expect(table(page).getByRole('button', { name: 'Undo' })).toBeVisible()

    await press(page, ring(page, MADRID_SOUTH))
    await expect(band(page)).toHaveText('Start: Build 1 · $3 · 1 loan · +$6 income')
    await expect(button(page, 'Build')).toBeDisabled()
    await expect(actionArea(page).getByText('Not complete')).toBeVisible()
    // The label sits beside the greyed Build, and the hint stays while hexes are ringed.
    await expect(actionArea(page).locator('.row > *')).toHaveText([
        'Build',
        'Not complete',
        'Build nothing',
        'Choose a ringed hex'
    ])
    await expect(ring(page, 'hex.8-16')).toHaveCount(0)

    await press(page, ring(page, TOLEDO))
    await expect(band(page)).toHaveText('Start: Build 2 · $7 · 2 loans · +$8 income')
    await expect(button(page, 'Build')).toBeEnabled()
    await expect(actionArea(page).getByText('Not complete')).toHaveCount(0)
    await expectNoSidewaysScroll(page)

    await press(page, table(page).getByRole('button', { name: 'Undo' }))
    await expect(band(page)).toHaveText('Start: Build 1 · $3 · 1 loan · +$6 income')
    await press(page, ring(page, TOLEDO))
    await press(page, button(page, 'Build'))

    await expect(band(page)).toHaveText('Pay off a loan?')
    await expect(actionArea(page).locator('.band .figures')).toHaveText(
        'Income $8 · interest $2 · cash $9 · 2 loans'
    )
    await expect(actionArea(page).getByRole('button')).toHaveText([
        'Pay off a loan: $6',
        'Keep loans'
    ])
    await expect(table(page).getByRole('button', { name: 'Undo' })).toHaveCount(0)
    await press(page, button(page, 'Keep loans'))
    await expect(band(page)).toHaveText('Choose an action')
})

test('Merge with no railway shows no rings and leaves Build greyed', async ({ page }) => {
    await createGame(page)
    await press(page, button(page, 'Merge'))
    await expect(band(page)).toHaveText('Merge')
    await expect(button(page, 'Build')).toBeDisabled()
    await expect(map(page).locator('polygon.target')).toHaveCount(0)
    await press(page, button(page, 'Build nothing'))
    await expect(band(page)).toHaveText('Choose an action')
})

test('Purchase gold-edges the open cards (as buttons on a phone), picks one, and Buy buys it', async ({
    page,
    isMobile
}) => {
    await createGame(page)
    await press(page, button(page, 'Purchase'))
    await expect(band(page)).toHaveText('Purchase')
    await expect(button(page, 'Buy')).toBeDisabled()
    await expect(ring(page, 'hex.7-5')).toBeAttached()
    if (isMobile) {
        const porto = actionArea(page).getByRole('button', { name: '$4 Porto' })
        await expect(porto).toBeVisible()
        expect((await porto.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(34)
        await expect(actionArea(page).getByText('Choose a gold-edged card')).toHaveCount(0)
        await expectNoSidewaysScroll(page)
        await press(page, porto)
    } else {
        await expect(actionArea(page).getByText('Choose a gold-edged card')).toBeVisible()
        await press(page, table(page).locator('[data-cards] button[data-card="card.porto"]'))
    }
    await expect(band(page)).toHaveText('Purchase: Porto · $4 · 1 loan')
    await press(page, button(page, 'Buy'))
    await expect(band(page)).toHaveText('Choose an action')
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
    expect(
        (await table(page).getByRole('button', { name: 'Undo' }).boundingBox())?.height ?? 0
    ).toBeGreaterThanOrEqual(34)
    for (const name of ['Build', 'Build nothing']) {
        expect((await button(page, name).boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(34)
    }
})
