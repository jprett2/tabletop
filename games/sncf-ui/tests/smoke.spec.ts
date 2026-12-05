import { expect, test } from '@playwright/test'
import {
    actionArea,
    expectNoAnimation,
    failOnPageErrors,
    map,
    openScenario,
    press,
    session,
    table
} from './table.js'

failOnPageErrors()

// A short hotseat game played to its end by presses alone, from the harness's last-turn scenario:
// a sale and a purchase, then a build into Marseille, which ends the game.
test('plays a sale and purchase and a build into Marseille through to the end panel', async ({
    page
}) => {
    await openScenario(page, 'Last turn')
    const trader = await session(page, (s) => s.getPlayerName(s.myPlayerId ?? ''))

    // The seat on the clock sells one share and buys one.
    const sell = actionArea(page)
        .getByRole('group', { name: 'Sell one' })
        .getByRole('button')
        .and(page.locator(':enabled'))
        .first()
    await press(page, sell)
    await expect(actionArea(page)).toContainText('Buy 1 or 2')
    const buy = actionArea(page).locator('.split-btn').first()
    await press(page, buy)
    const builder = await session(page, (s) => s.getPlayerName(s.myPlayerId ?? ''))
    expect(builder).not.toBe(trader)

    // The next seat builds Yellow into Marseille and ends the build.
    await press(
        page,
        actionArea(page).getByRole('group', { name: 'Build' }).getByRole('button', {
            name: 'Yellow',
            exact: true
        })
    )
    await expect(actionArea(page)).toContainText('Place track')
    await press(page, map(page).getByRole('button', { name: 'Marseille', exact: true }))
    if (await session(page, (s) => s.building)) {
        await press(page, actionArea(page).getByRole('button', { name: 'End build', exact: true }))
    }

    // The end panel: the winner, every seat ranked, the status final.
    await expect(actionArea(page).getByRole('list', { name: 'Final scores' })).toBeVisible()
    await expect(actionArea(page).locator('.band')).toContainText(/ wins$|Tied with/)
    await expect(
        actionArea(page).getByRole('list', { name: 'Final scores' }).locator(':scope > li')
    ).toHaveCount(4)
    await expect(table(page).getByRole('region', { name: 'Status' })).toContainText('final')
    expect(await session(page, (s) => s.gameState.result)).toBeDefined()
    await expectNoAnimation(page)
})
