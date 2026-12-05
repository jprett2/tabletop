import { expect, test, type Locator, type Page } from '@playwright/test'
import { actionBox, band, playInitialAuctions, progress, startHotseat } from './harness.js'

// Presses "Buy" rings until one belongs to a railroad with another President, so the row offers
// a price rather than buying at once; each other one is taken back with Undo.
async function stageOffer(scope: Page | Locator) {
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

// The board's ground (its land, the water over it) covers the whole view of the map's frame, so
// nothing behind the frame shows through, in the column or in full screen.
async function expectGroundCovers(scope: Page | Locator) {
    const land = scope.locator('svg.board .ground > rect')
    await expect(land).toHaveCount(1)
    // The view settles a moment after the frame changes size.
    await expect(async () => {
        const view = await scope.locator('.frame-measure').boundingBox()
        const ground = await land.boundingBox()
        expect(view).not.toBeNull()
        expect(ground).not.toBeNull()
        if (!view || !ground) return
        expect(ground.x).toBeLessThanOrEqual(view.x)
        expect(ground.y).toBeLessThanOrEqual(view.y)
        expect(ground.x + ground.width).toBeGreaterThanOrEqual(view.x + view.width)
        expect(ground.y + ground.height).toBeGreaterThanOrEqual(view.y + view.height)
    }).toPass({ timeout: 5_000 })
}

// The cities whose names a ring or its tag covers on the map as drawn: every name under the
// rings, less those lifted over them. Lifted names must come after every ring.
async function coveredNames(page: Page): Promise<string[]> {
    await expect(page.locator('[data-link]').first()).toBeVisible()
    return page.locator('svg.board').evaluate((svg) => {
        const drawn = [...svg.querySelectorAll('g.ring, [data-lifted]')]
        const firstLifted = drawn.findIndex((node) => node.hasAttribute('data-lifted'))
        const lastRing = drawn.findLastIndex((node) => node.matches('g.ring'))
        if (firstLifted !== -1 && firstLifted < lastRing) return ['a lifted name under a ring']
        const rings = [...svg.querySelectorAll('g.ring rect')].map((rect) =>
            rect.getBoundingClientRect()
        )
        const lifted = new Set(
            [...svg.querySelectorAll('[data-lifted]')].map((name) =>
                name.getAttribute('data-lifted')
            )
        )
        return [...svg.querySelectorAll('text.name[data-city]')]
            .filter((name) => !lifted.has(name.getAttribute('data-city')))
            .filter((name) => {
                const box = name.getBoundingClientRect()
                return rings.some(
                    (ring) =>
                        box.left < ring.right &&
                        ring.left < box.right &&
                        box.top < ring.bottom &&
                        ring.top < box.bottom
                )
            })
            .map((name) => name.getAttribute('data-city') ?? '')
    })
}

test.describe('city names in a pick step', () => {
    test.use({ viewport: { width: 1280, height: 900 } })

    test('no ring or tag covers a city name, at the free first link or building track', async ({
        page
    }) => {
        await startHotseat(page, 4)
        const box = actionBox(page)
        await box.getByRole('button', { name: 'Bid $0', exact: true }).click()
        while (!((await band(page).textContent()) ?? '').includes('Build the free first link')) {
            const before = await progress(page)
            await box.getByRole('button', { name: 'Pass', exact: true }).click()
            await expect.poll(() => progress(page)).not.toBe(before)
        }
        expect(await coveredNames(page)).toEqual([])

        await playInitialAuctions(page)
        await box.getByRole('button', { name: 'Skip', exact: true }).click()
        await expect(band(page)).toContainText('Build or buy track')
        expect(await coveredNames(page)).toEqual([])
    })
})

test.describe('full screen', () => {
    test.use({ viewport: { width: 1280, height: 900 } })

    test('the turn header and the action box come into full screen over the ground, and work there', async ({
        page
    }) => {
        await startHotseat(page, 4)
        await playInitialAuctions(page)
        await actionBox(page).getByRole('button', { name: 'Skip', exact: true }).click()
        await expect(band(page)).toContainText('Build or buy track')

        await page.getByRole('button', { name: 'Enter full screen' }).click()
        const full = page.getByRole('dialog', { name: 'Full screen view' })
        await expect(full).toBeVisible()
        const box = actionBox(full)
        await expect(box).toBeVisible()
        await expect(full.getByText('Your turn', { exact: true })).toBeVisible()
        await expectGroundCovers(full)

        // Stage a buy, step its price, offer, counter, undo the counter and decline, all inside
        // full screen.
        await stageOffer(full)
        await expect(full.getByRole('button', { name: 'Undo', exact: true })).toBeVisible()
        await expectGroundCovers(full)
        const price = Number(await box.getByRole('spinbutton').inputValue())
        await box.getByRole('button', { name: 'Lower the price' }).click()
        await box.getByRole('button', { name: `Offer $${price - 1}`, exact: true }).click()
        await expect(box.getByRole('button', { name: 'Decline', exact: true })).toBeVisible()
        await box.getByRole('button', { name: /^Counter \$/ }).click()
        await expect(box.getByRole('button', { name: 'Withdraw', exact: true })).toBeVisible()
        await full.getByRole('button', { name: 'Undo', exact: true }).click()
        await expect(box.getByRole('button', { name: 'Decline', exact: true })).toBeVisible()
        await box.getByRole('button', { name: 'Decline', exact: true }).click()
        await expect(band(full)).toContainText('Build or buy track')
        await box.getByRole('button', { name: 'Done', exact: true }).click()
        await expect(band(full)).toContainText('Pay dividends')

        await full.getByRole('button', { name: 'Exit full screen' }).click()
        await expect(full).toBeHidden()
        await expect(page.getByRole('region', { name: 'Action' })).toHaveCount(1)
        await expect(band(page)).toContainText('Pay dividends')
    })
})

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
async function payFiveHolders(page: Page, railroadId: string) {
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
}

// From 40rem the action box keeps one height, so the map does not move between steps.
for (const width of [640, 744, 1024]) {
    test.describe(`narrow desktop at ${width}`, () => {
        test.use({ viewport: { width, height: 900 } })

        test('the map keeps its top from offer stock through a counter to dividends paying five holders', async ({
            page
        }) => {
            await startHotseat(page, 5)
            await playInitialAuctions(page)
            const frame = page.locator('.board-frame')
            const offerTop = (await frame.boundingBox())?.y
            await expectRowFits(page)
            await expectGroundCovers(page)

            await actionBox(page).getByRole('button', { name: 'Skip', exact: true }).click()
            await expect(band(page)).toContainText('Build or buy track')
            expect((await frame.boundingBox())?.y).toBe(offerTop)

            // The counter row, the longest of a sale.
            await stageOffer(page)
            await actionBox(page)
                .getByRole('button', { name: /^Offer \$/ })
                .click()
            await actionBox(page)
                .getByRole('button', { name: /^Counter \$/ })
                .click()
            await expect(actionBox(page).getByRole('button', { name: 'Withdraw' })).toBeVisible()
            expect((await frame.boundingBox())?.y).toBe(offerTop)
            await expectRowFits(page)
            await actionBox(page).getByRole('button', { name: 'Withdraw', exact: true }).click()
            await expect(band(page)).toContainText('Build or buy track')

            await actionBox(page).getByRole('button', { name: 'Done', exact: true }).click()
            await expect(band(page)).toContainText('Pay dividends')
            expect((await frame.boundingBox())?.y).toBe(offerTop)
            await expectRowFits(page)

            // The longest row of all: the same dividends paying all five seats.
            await payFiveHolders(page, 'SP')
            await expect(band(page)).toContainText('Pay dividends')
            expect((await frame.boundingBox())?.y).toBe(offerTop)
            await expectRowFits(page)
        })
    })
}

// Nothing in the action box is cut off.
async function expectRowFits(page: Page) {
    const overflow = await actionBox(page).evaluate((el) => el.scrollHeight - el.clientHeight)
    expect(overflow).toBeLessThanOrEqual(0)
}
