import { expect, test, type Locator, type Page } from '@playwright/test'
import {
    actionBox,
    band,
    openScenario,
    payFiveHolders,
    playInitialAuctions,
    progress,
    stageOffer,
    startHotseat
} from './harness.js'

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
// rings, less those lifted over them, and every name seen on a tag, lifted or not, which would
// hide the tag's figure. Lifted names must come after every ring, and tags after every ring and
// name, so nothing is drawn over a tag's figure.
async function coveredNames(page: Page): Promise<string[]> {
    await expect(page.locator('[data-link]').first()).toBeVisible()
    return page.locator('svg.board').evaluate((svg) => {
        const drawn = [...svg.querySelectorAll('g.ring, [data-lifted], text.tag')]
        const firstLifted = drawn.findIndex((node) => node.hasAttribute('data-lifted'))
        const lastRing = drawn.findLastIndex((node) => node.matches('g.ring'))
        if (firstLifted !== -1 && firstLifted < lastRing) return ['a lifted name under a ring']
        const firstTag = drawn.findIndex((node) => node.matches('text.tag'))
        const lastOther = drawn.findLastIndex((node) => !node.matches('text.tag'))
        if (firstTag < lastOther) return ['a tag under a ring or a lifted name']
        const meets = (a: DOMRect, b: DOMRect) =>
            a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
        const boxes = (selector: string) =>
            [...svg.querySelectorAll(selector)].map((node) => node.getBoundingClientRect())
        const rings = boxes('g.ring rect')
        const tags = boxes('g.tags rect, text.tag')
        const lifted = new Set(
            [...svg.querySelectorAll('[data-lifted]')].map((name) =>
                name.getAttribute('data-lifted')
            )
        )
        // A lifted name is drawn twice: under the rings, where it is not seen, and over them.
        const seen = [...svg.querySelectorAll('text.name[data-city], [data-lifted]')].flatMap(
            (name) => {
                const lift = name.getAttribute('data-lifted')
                const city = lift ?? name.getAttribute('data-city') ?? ''
                if (!lift && lifted.has(city)) return []
                return [{ city, lifted: lift !== null, box: name.getBoundingClientRect() }]
            }
        )
        return [
            ...seen
                .filter((name) => !name.lifted && rings.some((ring) => meets(name.box, ring)))
                .map((name) => name.city),
            ...seen
                .filter((name) => tags.some((tag) => meets(name.box, tag)))
                .map((name) => `${name.city} on a tag`)
        ]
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

    test('no name lies on a tag, building with rings to build and to buy', async ({ page }) => {
        expect(await openScenario(page, 'Building with rings')).toEqual([])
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
