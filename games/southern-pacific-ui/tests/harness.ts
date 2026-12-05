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

// The free first link each railroad takes where it may, so the first railroad to operate has
// links to buy from railroads with other Presidents.
export const FREE_LINKS = [
    'beaumont~houston',
    'marshall~tyler',
    'paris~texarkana',
    'mcalester~oklahoma-city',
    'fort-smith~tulsa',
    'galveston~houston'
]

// What changes with every action of the initial auctions: the seat to act (the harness names it)
// and the step's band.
export async function progress(page: Page): Promise<string> {
    const seat = await page.getByText(/It's your turn$/).textContent()
    return `${seat} | ${await actionBox(page).locator('.band').textContent()}`
}

// Initial auctions: each opener bids $8 for the President's share and everyone else passes,
// except that in the last auction the next seat outbids the opener once, so the GH&H's President
// is never the SP's, even with five seats; each railroad then builds its free first link.
export async function playInitialAuctions(page: Page) {
    let outbid = false
    for (let guard = 0; guard < 80; guard++) {
        const before = await progress(page)
        const title = (await band(page).textContent()) ?? ''
        const box = actionBox(page)
        if (title.includes('President’s share')) {
            const pass = box.getByRole('button', { name: 'Pass', exact: true })
            const mayPass = await pass.isVisible()
            const outbidding: boolean = mayPass && !outbid && title.startsWith('GH&H')
            if (mayPass && !outbidding) {
                await pass.click()
            } else {
                const field = box.getByRole('spinbutton')
                const lowest = Number(await field.getAttribute('min'))
                const highest = Number(await field.getAttribute('max'))
                const amount = Math.min(Math.max(8, lowest), highest)
                outbid ||= outbidding
                // The stepper resets to the lowest bid when the step's range is derived again.
                await expect(async () => {
                    await field.fill(String(amount))
                    await box
                        .getByRole('button', { name: `Bid $${amount}`, exact: true })
                        .click({ timeout: 1_000 })
                }).toPass()
            }
        } else if (title.includes('Build the free first link')) {
            const rings = page.locator('[data-link]')
            await expect(rings.first()).toBeVisible()
            const ids = await rings.evaluateAll((els) =>
                els.map((el) => el.getAttribute('data-link'))
            )
            const wanted = FREE_LINKS.find((id) => ids.includes(id)) ?? ids[0]
            await page.locator(`[data-link="${wanted}"]`).click()
        } else if (title.includes('Offer stock')) {
            return
        }
        await expect.poll(() => progress(page)).not.toBe(before)
    }
    throw new Error('the initial auctions never ended')
}
