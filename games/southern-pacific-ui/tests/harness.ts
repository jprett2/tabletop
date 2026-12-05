import { expect, test, type Locator, type Page } from '@playwright/test'

export const SEATS = ['Dana', 'Rhys', 'Ann', 'Tovah', 'Imre']

// A screenshot for review, saved with the test's results as <name>-<width>.png.
export async function shot(page: Page, name: string) {
    const width = page.viewportSize()?.width ?? 0
    await page.screenshot({ path: test.info().outputPath(`${name}-${width}.png`) })
}

// A hotseat game in the dev harness: the first seat is the harness's own player, the others are
// named from SEATS unless other names are given.
export async function startHotseat(
    page: Page,
    seats: number,
    seatNames: readonly string[] = SEATS
) {
    await page.goto('/')
    await page.getByRole('button', { name: 'New game', exact: true }).click()
    await page.getByPlaceholder('choose a name for your game').fill('Southern Pacific')
    await page.getByRole('button', { name: String(seats), exact: true }).click()
    const names = page.getByPlaceholder('player name')
    await expect(names).toHaveCount(seats)
    for (let i = 1; i < seats; i++) await names.nth(i).fill(seatNames[i] ?? SEATS[i])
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

// Presses "Buy" rings until one belongs to a railroad with another President, so the row offers
// a price rather than buying at once; each other one is taken back with Undo.
export async function stageOffer(scope: Page | Locator) {
    const box = actionBox(scope)
    // The rings show once the step's save has landed.
    await expect(scope.locator('[data-link]').first()).toBeVisible()
    const ids = await scope
        .locator('[data-link][aria-label$=" Buy"]')
        .evaluateAll((els) => els.map((el) => el.getAttribute('data-link')))
    for (const id of ids) {
        await scope.locator(`[data-link="${id}"]`).click()
        await expect(band(scope)).toContainText('Offer for')
        if (await box.getByRole('button', { name: /^Offer \$/ }).isVisible()) {
            return
        }
        await scope.getByRole('button', { name: 'Undo', exact: true }).click()
        await expect(band(scope)).toContainText('Build or buy track')
    }
    throw new Error('no link to make an offer for')
}

// The shape of a saved game this test edits: each railroad's holders and treasury, and the seats.
type ScenarioEdit = {
    state: {
        railroads: { id: string; owners: string[]; treasury: number }[]
        turnManager: { turnOrder: string[] }
    }
}

function isScenarioEdit(value: unknown): value is ScenarioEdit {
    if (typeof value !== 'object' || value === null || !('state' in value)) return false
    const state = value.state
    if (typeof state !== 'object' || state === null) return false
    if (!('railroads' in state) || !Array.isArray(state.railroads)) return false
    if (!('turnManager' in state)) return false
    const turns = state.turnManager
    return (
        typeof turns === 'object' &&
        turns !== null &&
        'turnOrder' in turns &&
        Array.isArray(turns.turnOrder) &&
        turns.turnOrder.every((id) => typeof id === 'string')
    )
}

// Saves the game as the harness's scenario, gives the operating railroad a share in every seat's
// hands and a treasury that pays each of them two figures, and opens it again: the dividends row
// at its longest, five holders paid.
export async function payFiveHolders(page: Page, railroadId: string) {
    await page.getByRole('button', { name: 'Scenarios' }).click()
    const saving = page.waitForEvent('download')
    await page.getByText('Save as scenario', { exact: true }).click()
    const chunks: Buffer[] = []
    for await (const chunk of await (await saving).createReadStream()) chunks.push(chunk)
    const scenario: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    expect(isScenarioEdit(scenario)).toBe(true)
    if (!isScenarioEdit(scenario)) return
    const railroad = scenario.state.railroads.find((candidate) => candidate.id === railroadId)
    expect(railroad).toBeDefined()
    if (!railroad) return
    railroad.owners = [...scenario.state.turnManager.turnOrder]
    railroad.treasury = 195
    await page.getByLabel('Scenario file').setInputFiles({
        name: 'five-holders.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(scenario))
    })
    await expect(actionBox(page).locator('.payout')).toHaveCount(5)
    // The menu stays open over the table after a file loads.
    await page.keyboard.press('Escape')
    await expect(page.getByText('Save as scenario', { exact: true })).toBeHidden()
}

// Opens a scenario from the harness's Scenarios menu, and returns the errors the page throws.
export async function openScenario(page: Page, name: string): Promise<string[]> {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('/')
    await page.getByRole('button', { name: 'Scenarios' }).click()
    await page.getByText(name, { exact: true }).click()
    await expect(page.getByTestId('sp-table')).toBeVisible({ timeout: 20_000 })
    await expect(band(page)).not.toHaveText('')
    return errors
}
