import { expect, test } from '@playwright/test'
import { createGame, failOnPageErrors } from './table.js'

test('the harness opens with a New game button and no page errors', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'New game', exact: true })).toBeVisible({
        timeout: 30_000
    })
    expect(errors).toEqual([])
})

test.describe('the title’s name', () => {
    failOnPageErrors()

    test('shows whole, “&” and all, in the page title and in the harness’s header for a new game', async ({
        page
    }) => {
        await createGame(page)
        await expect(page).toHaveTitle('Texas & Pacific')
        // The harness's top bar names the game on show.
        await expect(page.locator('div.truncate.text-2xl')).toHaveText('Texas & Pacific')
    })
})
