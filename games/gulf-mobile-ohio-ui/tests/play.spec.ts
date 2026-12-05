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

test('names a hex’s railroads by abbreviation while it is hovered', async ({ page, isMobile }) => {
    test.skip(isMobile, 'a mouse hovers; a phone holds a long press')
    await openScenario(page, 'Action choice')
    const cubes = map(page).locator('[data-cubes]').first()
    const railroadId = await cubes.locator('[data-railroad]').first().getAttribute('data-railroad')
    const railroads = await session(page, (shown) =>
        shown.board.railroads.map((railroad) => ({
            id: railroad.id,
            abbreviation: railroad.abbreviation
        }))
    )
    const abbreviation = railroads.find((railroad) => railroad.id === railroadId)?.abbreviation
    const cubeCount = await cubes.locator('[data-railroad]').count()
    await cubes.hover()
    const tag = map(page).locator('.railroad-tag')
    await expect(tag.locator('text')).toHaveCount(cubeCount)
    await expect(tag).toContainText(abbreviation ?? '?')
    await page.mouse.move(2, 2)
    await expect(map(page).locator('.railroad-tag')).toHaveCount(0)
})

test('shows no railroad tag while the map shows picks', async ({ page, isMobile }) => {
    test.skip(isMobile, 'a mouse hovers; a phone holds a long press')
    await openScenario(page, 'Charter build')
    const picked = await map(page)
        .locator('[data-pick]')
        .evaluateAll((picks) => picks.map((pick) => pick.getAttribute('data-pick')))
    const cubes = map(page).locator('[data-cubes]')
    const count = await cubes.count()
    let hovered = false
    for (let index = 0; index < count && !hovered; index++) {
        const hexId = await cubes.nth(index).getAttribute('data-cubes')
        if (picked.includes(hexId)) continue
        await cubes.nth(index).hover()
        hovered = true
    }
    expect(hovered).toBe(true)
    await expect(map(page).locator('[data-pick]').first()).toBeVisible()
    await expect(map(page).locator('.railroad-tag')).toHaveCount(0)
})
