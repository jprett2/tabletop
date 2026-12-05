import { expect, test, type Page } from '@playwright/test'
import {
    createGame,
    expectNoSidewaysScroll,
    failOnPageErrors,
    openScenario,
    session,
    settle,
    table
} from './table.js'

failOnPageErrors()

function myShares(page: Page) {
    return table(page).getByRole('region', { name: 'My shares', exact: true })
}

function card(page: Page, name: string) {
    return table(page).getByRole('region', { name, exact: true })
}

// The harness shows the game as one seat's client gets it: protected mode, viewed as that seat.
async function viewAs(page: Page, name: string) {
    await page.getByRole('button', { name: 'Options' }).click()
    await page.getByText('Protected mode', { exact: true }).click()
    await page.keyboard.press('Escape')
    await page.getByRole('combobox', { name: 'Protected view' }).selectOption({ label: name })
    await expect.poll(() => session(page, (s) => s.getPlayerName(s.myPlayerId ?? ''))).toBe(name)
    await settle(page)
}

// The seat on screen and every other seat with its share count (the harness seats the players in
// its own order).
async function seats(page: Page) {
    return session(page, (s) => ({
        me: s.getPlayerName(s.myPlayerId ?? ''),
        others: s.turnOrder
            .filter((playerId) => playerId !== s.myPlayerId)
            .map((playerId) => ({
                name: s.getPlayerName(playerId),
                count: s.shareCountOf(playerId)
            }))
    }))
}

// A card's holdings, colour by colour.
function holdingsOf(page: Page, name: string) {
    return card(page, name).getByRole('list', { name: 'Holdings' }).getByRole('listitem')
}

test.describe('my shares and the players panel', () => {
    test.skip(({ isMobile }) => isMobile, 'desktop: the Players tab sits in the sidebar')

    test('My shares lists every colour with its count, the share count against the limit and the score now', async ({
        page
    }) => {
        await createGame(page)
        const held = await session(page, (s) => s.myShares)
        const count = await session(page, (s) => s.shareCountOf(s.myPlayerId ?? ''))
        const score = await session(page, (s) => s.myScore)
        const rows = myShares(page).getByRole('list', { name: 'Holdings' }).getByRole('listitem')
        await expect(rows).toHaveCount(6)
        await expect(rows.nth(0)).toHaveText(
            new RegExp(`^\\s*Red\\s*${held?.['railroad.red'] ?? 0}$`)
        )
        await expect(myShares(page)).toContainText(`${count} / 15`)
        await expect(myShares(page)).toContainText(new RegExp(`Score now\\s*${score}$`))
        // A colour the player does not hold is muted, not left out.
        const zero = myShares(page).locator('li.zero')
        const unheld = Object.values(held ?? {}).filter((n) => n === 0).length
        await expect(zero).toHaveCount(unheld)
    })

    test('the player’s card shows their holdings and every other card only its share count', async ({
        page
    }) => {
        await createGame(page)
        const { me, others } = await seats(page)
        await expect(holdingsOf(page, me)).toHaveCount(6)
        await expect(card(page, me)).toContainText('you')
        await expect(card(page, me)).toContainText('Score now')
        await expect(card(page, me)).toContainText('to act')
        for (const { name, count } of others) {
            await expect(
                card(page, name).getByText('Holdings hidden', { exact: true })
            ).toBeVisible()
            await expect(card(page, name).getByRole('list')).toHaveCount(0)
            await expect(card(page, name)).toContainText(`Shares ${count} / 15`)
        }
    })

    test('on a seat’s projected view the rendered panel shows that seat’s colours and no other seat’s', async ({
        page
    }) => {
        await createGame(page)
        await viewAs(page, 'Rhys')
        // The view holds only Rhys's shares.
        expect(
            await session(page, (s) =>
                s.gameState.players
                    .filter((p) => p.shares !== undefined)
                    .map((p) => s.getPlayerName(p.playerId))
            )
        ).toEqual(['Rhys'])
        const { me, others } = await seats(page)
        expect(me).toBe('Rhys')
        await expect(holdingsOf(page, 'Rhys')).toHaveCount(6)
        for (const { name } of others) {
            await expect(
                card(page, name).getByText('Holdings hidden', { exact: true })
            ).toBeVisible()
            await expect(card(page, name).locator('.cube')).toHaveCount(0)
        }
        const held = await session(page, (s) => s.myShares)
        expect(held).toEqual(await session(page, (s) => s.holdingsOf(s.myPlayerId ?? '')))
        await expect(myShares(page).getByRole('listitem')).toHaveCount(6)
    })

    test('at the end every card shows its holdings and score, and over the limit its loss', async ({
        page
    }) => {
        await openScenario(page, 'End with a penalty')
        const scores = await session(page, (s) => [...s.endScores.entries()])
        for (const [playerId, { score, penalty }] of scores) {
            const name = playerId.charAt(0).toUpperCase() + playerId.slice(1)
            await expect(card(page, name).getByRole('list', { name: 'Holdings' })).toBeVisible()
            await expect(card(page, name).locator('.head')).toContainText(String(score))
            if (penalty > 0) await expect(card(page, name)).toContainText(`Over limit −${penalty}`)
            else await expect(card(page, name)).not.toContainText('Over limit')
            await expect(card(page, name)).not.toContainText('to act')
        }
        await expect(card(page, 'Tovah').locator('.foot .over').first()).toHaveText(
            'Shares 17 / 15'
        )
        // A seat's own client: My shares scores the holdings, no longer "now".
        await viewAs(page, 'Dana')
        await expect(myShares(page)).toContainText('Score')
        await expect(myShares(page)).not.toContainText('Score now')
    })
})

test.describe('my shares on a phone', () => {
    test.skip(({ isMobile }) => !isMobile, 'phone only')

    test('take one compact block in the game column under the status line', async ({ page }) => {
        await createGame(page)
        const column = table(page).locator('.game-column')
        await expect(column.getByRole('region', { name: 'My shares' })).toHaveCount(1)
        const items = myShares(page).getByRole('listitem')
        await expect(items).toHaveCount(6)
        // The six colours sit on one line.
        const tops = await items.evaluateAll((all) =>
            all.map((item) => Math.round(item.getBoundingClientRect().top))
        )
        expect(new Set(tops).size).toBe(1)
        const status = await table(page).getByRole('region', { name: 'Status' }).boundingBox()
        const shares = await myShares(page).boundingBox()
        expect(shares?.y ?? 0).toBeGreaterThan(status?.y ?? 0)
        await expectNoSidewaysScroll(page)
    })
})
