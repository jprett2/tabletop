import { expect, test } from '@playwright/test'
import { actionArea, failOnPageErrors, openScenario, press, session, table } from './table.js'

failOnPageErrors()

// The status block's tied Cubes left rows choose a charter's colour, as the colour buttons do.
test('edges the tied colours in Cubes left, and pressing one chooses the colour', async ({
    page,
    isMobile
}) => {
    test.skip(
        isMobile,
        'on a phone the status block is a swipe away; the action box offers the same'
    )
    await openScenario(page, 'Colour choice')
    const status = table(page).getByRole('region', { name: 'Status' })
    const tied = status.locator('button.tied')
    const offered = await session(page, (shown) =>
        shown.colourChoices.map((choice) => choice.colour)
    )
    expect(offered.length).toBeGreaterThan(1)
    await expect(tied).toHaveCount(offered.length)
    await expect(actionArea(page).locator('.row .gmo-btn')).toHaveCount(offered.length)

    const railroadId = await session(page, (shown) => shown.charterRailroadId)
    await press(page, tied.nth(1))
    await expect(tied).toHaveCount(0)
    const colour = await session(page, (shown) => {
        const railroadId = shown.gameState.building?.railroadId
        const railroad = railroadId ? shown.gameState.railroads[railroadId] : undefined
        return railroad?.status === 'chartered' ? railroad.colour : undefined
    })
    expect(railroadId).toBeDefined()
    expect(colour).toBe(offered[1])
})
