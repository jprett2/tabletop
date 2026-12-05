import { expect, test } from '@playwright/test'
import {
    expectNoRulesText,
    expectNoSidewaysScroll,
    exposeSession,
    failOnPageErrors,
    map,
    session,
    settle,
    table
} from './table.js'

failOnPageErrors()

// The create form's Map option, Southern US first and chosen, then each expansion map; a game made
// on France or Germany opens its own board, drawn from its data: today a frame with no hexes.
for (const [mapId, mapName] of [
    ['france', 'France'],
    ['germany', 'Germany']
] as const) {
    test(`offers ${mapName} on the create form, and opens a ${mapName} game on its own board`, async ({
        page
    }) => {
        await exposeSession(page)
        await page.goto('/', { waitUntil: 'networkidle' })
        await page.getByRole('button', { name: 'New game' }).click()
        const choice = page.locator('select#map')
        await expect(choice).toHaveValue('south')
        // The platform's select leads with its own placeholder.
        await expect(choice.locator('option:not([disabled])')).toHaveText([
            'Southern US',
            'France',
            'Germany'
        ])
        await page.getByPlaceholder('choose a name for your game').fill('Gulf')
        const names = page.getByPlaceholder('player name')
        for (const [index, seat] of ['Rhys', 'Ann', 'Tovah'].entries()) {
            await names.nth(index + 1).fill(seat)
        }
        await choice.selectOption(mapId)
        await page.getByRole('button', { name: 'Create Game' }).click()
        await expect(map(page)).toBeVisible({ timeout: 30_000 })
        await settle(page)

        const shown = await session(page, (gameSession) => ({
            mapId: gameSession.gameState.mapId,
            hexes: gameSession.board.hexes.length,
            railroads: gameSession.board.railroads.map((railroad) => railroad.id)
        }))
        expect(shown.mapId).toBe(mapId)
        expect(shown.hexes).toBe(0)
        await expect(map(page).locator('polygon, [data-cubes], [data-pick]')).toHaveCount(0)
        const cards = table(page).getByRole('region', { name: 'Railroads' }).locator('.card')
        await expect(cards).toHaveCount(shown.railroads.length)
        await expectNoRulesText(page)
        await expectNoSidewaysScroll(page)
    })
}
