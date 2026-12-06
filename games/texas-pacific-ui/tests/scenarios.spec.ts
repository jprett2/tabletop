import { expect, test, type Page } from '@playwright/test'
import {
    SCENARIOS,
    actionArea,
    expectNoAnimation,
    expectNoRulesText,
    failOnPageErrors,
    header,
    map,
    openScenario,
    press,
    session,
    table
} from './table.js'

failOnPageErrors()

function band(page: Page) {
    return actionArea(page).getByTestId('band')
}

function card(page: Page, railroad: string) {
    return table(page)
        .getByRole('region', { name: 'Railroads' })
        .locator(`[data-railroad="${railroad}"]`)
}

// Every scenario loads in the harness, with no rules text and nothing moving.
for (const scenario of SCENARIOS) {
    test(`${scenario} loads in the harness, with no rules text and no animation`, async ({
        page
    }) => {
        await openScenario(page, scenario)
        await expect(map(page)).toBeVisible()
        await expectNoRulesText(page)
        await expectNoAnimation(page)
    })
}

test('the initial auction asks the seat to bid for the GH&H’s certificate', async ({ page }) => {
    await openScenario(page, 'Initial auction')
    await expect(band(page)).toContainText(/GHH\s*Initial auction · One share/i)
    await expect(actionArea(page).getByRole('button', { name: 'Pass', exact: true })).toBeVisible()
    await expect(actionArea(page).locator('.token.passed')).not.toHaveCount(0)
})

test('the mid-game Decision offers Stock, Ranch and Track in round 3', async ({ page }) => {
    await openScenario(page, 'Mid game decision')
    await expect(band(page)).toHaveText('Pick an action')
    await expect(actionArea(page).locator('button.decision:enabled')).toHaveCount(3)
    await expect(table(page).getByRole('region', { name: 'Progress' })).toContainText(
        'Round 3 of 8'
    )
})

test('the Track build lights its picks with their costs, one hex built', async ({ page }) => {
    await openScenario(page, 'Track build')
    await expect(band(page)).toContainText(/Track · (2 builds left|any builds)/i)
    await expect(map(page).locator('g.pick').first()).toBeVisible()
    await expect(actionArea(page).getByRole('button').last()).toHaveText('End track')
})

test('with five ranches taken, taking a sixth opens the T&P straight into its auction', async ({
    page
}) => {
    await openScenario(page, 'Ranch five taken')
    await press(page, actionArea(page).getByRole('button', { name: /^Ranch, \d of 4$/ }))
    await expect(band(page)).toContainText('5 of 22 taken')
    await press(page, map(page).locator('g.pick').first())
    await expect(band(page)).toContainText(/T&P opens\s*Opening auction · One share/i)
    await expect(card(page, 'TP')).not.toContainText('Not open')
})

test('the T&P opening shows its black band and the T&P card open', async ({ page }) => {
    await openScenario(page, 'Texas pacific opening')
    await expect(band(page)).toContainText(/T&P opens\s*Opening auction · One share/i)
    await expect(band(page)).toContainText(/minimum \$\d+/)
    await expect(card(page, 'TP')).not.toContainText('Not open')
})

test('Go West shows first in the row with its payout a share, End track last', async ({ page }) => {
    await openScenario(page, 'Go west offered')
    const row = actionArea(page).getByRole('button')
    await expect(row.first()).toHaveText(/^Go West · \$\d+ a share$/)
    await expect(row.last()).toHaveText('End track')
})

test('a railroad gone West reads Gone West on its card, and History has its payout', async ({
    page
}) => {
    await openScenario(page, 'Gone west')
    await expect(table(page).getByRole('region', { name: 'Railroads' })).toContainText('Gone West')
    await table(page).getByRole('tab', { name: 'History' }).click()
    await table(page)
        .getByTestId('history')
        .getByRole('button')
        .evaluateAll((heads) => {
            for (const head of heads) {
                if (head.getAttribute('aria-expanded') === 'false' && head instanceof HTMLElement) {
                    head.click()
                }
            }
        })
    await expect(table(page).getByTestId('history')).toContainText(
        /\w+ went West, \$\d+ a share: \w+ \+\$\d+/
    )
})

test('General Dividends just paid show in History, per player, a share, the round numbered', async ({
    page
}) => {
    await openScenario(page, 'General dividends')
    const paid = await session(page, (s) => s.gameState.round() - 1)
    await table(page).getByRole('tab', { name: 'History' }).click()
    const round = table(page)
        .getByTestId('history')
        .getByRole('region', { name: `Round ${paid}` })
    await expect(round.locator('li.event').first()).toHaveText(/^General Dividends: /)
    await expect(round.locator('li.event').nth(1)).toHaveText(/^A share: /)
})

test('the game end names the winner, ranks every player, and shows no tiebreak', async ({
    page
}) => {
    await openScenario(page, 'Game end')
    await expect(header(page)).toHaveText(/Game over/i)
    const end = actionArea(page).getByTestId('game-end')
    await expect(end.getByTestId('band')).toContainText(/^\w+ wins/)
    await expect(end.getByTestId('band')).toContainText(/Game over after round \d+/)
    await expect(end.locator('.rank.winner')).toHaveCount(1)
    await expect(end.locator('.tiebreak')).toHaveCount(0)
})

test('a tie on cash is settled by fewer shares in one line', async ({ page }) => {
    await openScenario(page, 'Game end tiebreak')
    const end = actionArea(page).getByTestId('game-end')
    await expect(end.getByTestId('band')).toContainText(/^\w+ wins/)
    await expect(end.locator('.tiebreak')).toHaveText(/^Tied at \$\d+: fewer shares$/)
})

test('a shared win names both winners and outlines both', async ({ page }) => {
    await openScenario(page, 'Shared win')
    const end = actionArea(page).getByTestId('game-end')
    await expect(end.getByTestId('band')).toContainText(/^\w+ and \w+ share the win/)
    await expect(end.locator('.tiebreak')).toHaveText(/^Tied at \$\d+: same shares and ranches$/)
    await expect(end.locator('.rank.winner')).toHaveCount(2)
})
