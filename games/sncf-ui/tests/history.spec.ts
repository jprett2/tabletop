import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    createGame,
    failOnPageErrors,
    openScenario,
    session,
    settle,
    table,
    tokenColour
} from './table.js'

failOnPageErrors()

function history(page: Page) {
    return table(page).getByRole('region', { name: 'Game history' })
}

async function openHistoryTab(page: Page) {
    await table(page).getByRole('tab', { name: 'History' }).click()
    await expect(history(page)).toBeVisible()
}

function round(page: Page, label: string) {
    return history(page).getByRole('button', { name: label, exact: true })
}

test.describe('the history panel', () => {
    test.skip(({ isMobile }) => isMobile, 'desktop: the History tab sits in the sidebar')

    test('tells each turn in one line, the railroads with their cubes, under its round, and setup at the foot', async ({
        page
    }) => {
        await createGame(page)
        const first = await session(page, (s) => s.getPlayerName(s.myPlayerId ?? ''))
        // A build of one track, then the next seat's sale and buy.
        await page.evaluate(() => window.snSession.chooseBuild(window.snSession.buildChoices[0]))
        await settle(page)
        await page.evaluate(() => window.snSession.buildTrack(window.snSession.legalHexes[0]))
        await settle(page)
        if (await page.evaluate(() => window.snSession.building)) {
            await page.evaluate(() => window.snSession.endBuild())
            await settle(page)
        }
        const second = await session(page, (s) => s.getPlayerName(s.myPlayerId ?? ''))
        await page.evaluate(() => {
            const sold = window.snSession.sellChoices.find((choice) => choice.sellable)
            return sold && window.snSession.sellShare(sold.railroadId)
        })
        await settle(page)
        await page.evaluate(() => {
            const choice = window.snSession.buyChoices.find((c) => c.two)
            return choice && window.snSession.buyShares(choice.railroadId, 2)
        })
        await settle(page)

        await openHistoryTab(page)
        await expect(round(page, 'Round 1')).toHaveAttribute('aria-expanded', 'true')
        const lines = history(page).locator('ol').first().getByRole('listitem')
        await expect(lines).toHaveCount(2)
        await expect(lines.nth(0)).toHaveText(new RegExp(`^${first} built \\w+ ×1`))
        await expect(lines.nth(1)).toHaveText(new RegExp(`^${second} sold \\w+ · bought \\w+ ×2$`))
        await expect(lines.nth(0).locator('.cube')).toHaveCount(1)
        await expect(lines.nth(1).locator('.cube')).toHaveCount(2)
        await expect(history(page)).toContainText('Railroads placed in the suburbs')
        await expect(history(page)).toContainText('Opening shares drawn')
    })

    test('opens the latest three rounds, folds the older ones to their counts, and marks the turns that gained points', async ({
        page
    }) => {
        await openScenario(page, 'End with a penalty')
        await openHistoryTab(page)
        const last = await session(page, (s) => s.gameState.turnManager.turnCounts)
        const rounds = Math.max(...Object.values(last))
        for (let number = rounds; number >= 1; number--) {
            await expect(round(page, `Round ${number}`)).toHaveAttribute(
                'aria-expanded',
                number > rounds - 3 ? 'true' : 'false'
            )
        }
        await expect(history(page).locator('.summary').first()).toHaveText(
            /^\d+ built · \d+ traded$/
        )
        const winner = await session(page, (s) => s.getPlayerName(s.gameState.winningPlayerIds[0]))
        await expect(history(page).getByText(`Game over: ${winner} wins`)).toBeVisible()

        // A folded round opens on a press.
        await round(page, 'Round 1').click()
        await expect(round(page, 'Round 1')).toHaveAttribute('aria-expanded', 'true')
        await expect(history(page).locator('.summary')).toHaveCount(rounds - 4)

        // A turn in which a city gained points carries a light rule.
        const gained = history(page).locator('li.gain').first()
        await expect(gained).toContainText('+')
        await expect(gained).toHaveCSS('border-left-color', await tokenColour(page, '--sn-muted'))
        await expect(history(page).locator('li:not(.gain)').first()).toHaveCSS(
            'border-left-width',
            '0px'
        )
    })
})

test.describe('the history description', () => {
    test('words the turn on screen in History View as the history panel does', async ({ page }) => {
        await openScenario(page, 'Sale and purchase')
        await page.evaluate(() => {
            const choice = window.snSession.buyChoices.find((c) => c.one)
            return choice && window.snSession.buyShares(choice.railroadId, 1)
        })
        await settle(page)
        await table(page)
            .getByRole('button', { name: 'step backwards' })
            .filter({ visible: true })
            .click()
        await expect(actionArea(page)).toContainText('History')
        await expect(actionArea(page)).toContainText(/sold \w+$/)
        await table(page)
            .getByRole('button', { name: 'step backwards' })
            .filter({ visible: true })
            .click()
        await expect(actionArea(page)).toContainText('History')
    })
})
