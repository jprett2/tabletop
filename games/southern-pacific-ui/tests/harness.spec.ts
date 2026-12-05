import { expect, test } from '@playwright/test'

test('the dev harness creates a Southern Pacific game without page errors', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('/')
    await expect(page).toHaveTitle('Southern Pacific')
    await page.getByRole('button', { name: 'New game', exact: true }).click()
    await page.getByPlaceholder('choose a name for your game').fill('Southern Pacific')
    const names = page.getByPlaceholder('player name')
    for (let i = 1; i < (await names.count()); i++) await names.nth(i).fill(`Player ${i + 1}`)
    await page.getByRole('button', { name: 'Create Game', exact: true }).click()
    await expect(page.getByText('Player 2').first()).toBeVisible({ timeout: 20_000 })
    expect(errors).toEqual([])
})
