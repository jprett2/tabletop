import { expect, test } from '@playwright/test'
import { actionArea, failOnPageErrors, openScenario, press, session, table } from './table.js'

failOnPageErrors()

// The railroad cards: every railroad of the map in its order, the staged action's railroads
// gold-edged and pressable, the railroad in play edged in ink.
test('edges the staged action’s railroads in gold, and pressing a card chooses its railroad', async ({
    page,
    isMobile
}) => {
    test.skip(isMobile, 'on a phone the cards are a swipe away; the action box offers the same')
    await openScenario(page, 'Action choice')
    const cards = table(page).getByRole('region', { name: 'Railroads' }).locator('.card')
    const order = await session(page, (shown) =>
        shown.board.railroads.map((railroad) => railroad.id)
    )
    expect(
        await cards.evaluateAll((shown) => shown.map((card) => card.getAttribute('data-railroad')))
    ).toEqual(order)
    await expect(cards.and(page.locator('.pick'))).toHaveCount(0)

    const area = actionArea(page)
    await press(page, area.getByRole('button', { name: 'Charter a railroad' }))
    const offered = await session(page, (shown) => shown.pickableRailroadIds)
    const picks = cards.and(page.locator('button.pick'))
    expect(
        await picks.evaluateAll((shown) => shown.map((card) => card.getAttribute('data-railroad')))
    ).toEqual(offered)

    const chosen = offered[0]
    const name = await session(page, (shown) => shown.railroadName(shown.pickableRailroadIds[0]))
    await press(page, cards.and(page.locator(`[data-railroad="${chosen}"]`)))
    await expect(area.locator('.band').first()).toHaveText(`Charter auction · ${name}`)
    await expect(cards.and(page.locator('.in-play'))).toHaveCount(1)
    await expect(cards.and(page.locator('.in-play'))).toHaveAttribute('data-railroad', chosen)
    await expect(cards.and(page.locator('.pick'))).toHaveCount(0)
})
