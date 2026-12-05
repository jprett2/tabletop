import { expect, type Locator, type Page } from '@playwright/test'

export const SEATS = ['Dana', 'Rhys', 'Ann', 'Tovah', 'Imre']

// A hotseat game in the dev harness: the first seat is the harness's own player, the others are
// named from SEATS.
export async function startHotseat(page: Page, seats: number) {
    await page.goto('/')
    await page.getByRole('button', { name: 'New game', exact: true }).click()
    await page.getByPlaceholder('choose a name for your game').fill('Southern Pacific')
    await page.getByRole('button', { name: String(seats), exact: true }).click()
    const names = page.getByPlaceholder('player name')
    await expect(names).toHaveCount(seats)
    for (let i = 1; i < seats; i++) await names.nth(i).fill(SEATS[i])
    await page.getByRole('button', { name: 'Create Game', exact: true }).click()
    await expect(page.getByTestId('sp-table')).toBeVisible({ timeout: 20_000 })
}

export const actionBox = (scope: Page | Locator) =>
    scope.getByRole('region', { name: 'Action' }).last()
export const band = (scope: Page | Locator) => actionBox(scope).locator('.band .title')
