import { expect, test } from '@playwright/test'
import {
    actionArea,
    expectNoRulesText,
    failOnPageErrors,
    openScenario,
    session,
    table
} from './table.js'

failOnPageErrors()

// A finished game: the end panel ranks every player with the winners outlined, and the History tab
// tells the turns newest first, the end last.
test('ranks every player on the end panel, and History tells the turns newest first', async ({
    page
}) => {
    await openScenario(page, 'Six colours end')
    const end = await session(page, (shown) => ({
        players: shown.gameState.players.length,
        winners: shown.gameState.winningPlayerIds.length,
        turns: shown.historyTurns.map((turn) => turn.title)
    }))
    const tiles = actionArea(page).getByRole('list', { name: 'Final VP' }).locator('li')
    await expect(tiles).toHaveCount(end.players)
    await expect(tiles.and(page.locator('.winner'))).toHaveCount(end.winners)
    await expect(tiles.first()).toContainText(/^\s*1\s/)

    await table(page).getByText('History', { exact: true }).first().click()
    const history = table(page).getByRole('region', { name: 'History' })
    const headings = history.locator('.heading')
    await expect(headings).toHaveCount(end.turns.length)
    await expect(headings.first()).toHaveText(new RegExp(`^\\s*${end.turns.at(-1)}`))
    await expect(history.locator('li.result').first()).toHaveText(/game over$/)
    await expectNoRulesText(page)
})
