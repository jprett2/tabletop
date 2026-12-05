import { expect, test } from '@playwright/test'
import {
    actionArea,
    expectNoSidewaysScroll,
    failOnPageErrors,
    map,
    openScenario,
    press,
    session,
    table
} from './table.js'

failOnPageErrors()

// The first turn played headless by the buttons and the map: the forced charter, its auction, the
// home cube placed on a ring and taken back with Undo.
test('plays the forced first charter by the buttons and the map, and Undo takes the cube back', async ({
    page
}) => {
    await openScenario(page, 'First action')
    const area = actionArea(page)
    const undo = table(page).getByRole('button', { name: 'Undo' }).first()
    await expect(undo).toHaveCount(0)

    await press(page, area.getByRole('button', { name: 'Charter Line A' }))
    await expect(area.locator('.band').first()).toHaveText(/^\s*Charter auction · Line A\s*$/)
    await expect(undo).toHaveCount(0)

    await area.getByRole('button', { name: 'Raise the bid' }).click()
    for (let raise = 1; raise < 9; raise++) {
        await area.getByRole('button', { name: 'Raise the bid' }).click()
    }
    await press(page, area.getByRole('button', { name: 'Bid $9' }))
    for (let seat = 0; seat < 3; seat++) {
        await press(page, area.getByRole('button', { name: 'Drop out' }))
    }

    await expect(area.locator('.band').first()).toHaveText(/^\s*Line A · Build: \$9 left\s*$/)
    const ring = map(page).locator('[data-pick]').first()
    const hexId = await ring.getAttribute('data-pick')
    await press(page, ring)
    await expect(area.locator('.band').first()).toHaveText(/^\s*Line A · Build: \$6 left\b/)
    expect(await session(page, (shown) => Object.keys(shown.gameState.track).length)).toBe(1)
    await expect(map(page).locator(`[data-cubes="${hexId}"]`)).toHaveCount(1)

    await press(page, undo)
    await expect(area.locator('.band').first()).toHaveText(/^\s*Line A · Build: \$9 left\s*$/)
    await expect(map(page).locator(`[data-cubes="${hexId}"]`)).toHaveCount(0)
    await expectNoSidewaysScroll(page)
})

test('stages an action on its first press, offers its railroads, and Undo steps back', async ({
    page
}) => {
    await openScenario(page, 'Action choice')
    const area = actionArea(page)
    await press(page, area.getByRole('button', { name: 'Auction a common share' }))
    await expect(area.locator('.band').first()).toHaveText(/^\s*Auction a common share\s*$/)
    const railroads = area.locator('.row .gmo-btn.pick')
    expect(await railroads.count()).toBeGreaterThan(0)
    await press(page, table(page).getByRole('button', { name: 'Undo' }).first())
    await expect(area.locator('.band').first()).toHaveText(/^\s*Choose an action\s*$/)
    await expect(area.getByRole('button', { name: 'Pass' })).toBeEnabled()
})
