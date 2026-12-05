import { expect, test, type Page } from '@playwright/test'
import { actionBox, band, shot } from './harness.js'

// The harness's scenarios (src/scenarios), as its Scenarios menu names them.
const SCENARIOS = [
    'Initial auction',
    'Free first link',
    'Offer stock',
    'Offer stock auction',
    'Offer stock new president',
    'Building with rings',
    'Sale offer',
    'Sale counter',
    'Pay dividends',
    'Bull market offer',
    'Bull market auction',
    'Bull market unbid',
    'Game end cubes',
    'Game end shares'
]

const PHONE = {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true
}

// Opens a scenario from the harness's Scenarios menu, failing on any error the page throws.
async function openScenario(page: Page, name: string) {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('/')
    await page.getByRole('button', { name: 'Scenarios' }).click()
    await page.getByText(name, { exact: true }).click()
    await expect(page.getByTestId('sp-table')).toBeVisible({ timeout: 20_000 })
    await expect(band(page)).not.toHaveText('')
    return errors
}

// Nothing in the action box is cut off and nothing on the page scrolls sideways.
async function expectWhole(page: Page) {
    const fits = await page.evaluate(() => {
        const box = [...document.querySelectorAll('.action-box')].at(-1)
        return {
            sideways: document.documentElement.scrollWidth - window.innerWidth,
            cut: box ? box.scrollHeight - box.clientHeight : 0
        }
    })
    expect(fits.sideways).toBe(0)
    expect(fits.cut).toBeLessThanOrEqual(0)
}

// The title's own controls (Undo, and the action box's buttons and fields) under 34 px tall.
function shortControls(page: Page): Promise<string[]> {
    return page
        .locator('.sp-table .header button, .sp-table .action-box :is(button, input)')
        .evaluateAll((controls) =>
            controls.flatMap((control) => {
                const box = control.getBoundingClientRect()
                if (box.width === 0 || box.height >= 34 - 0.5) return []
                return [`${control.textContent?.trim()} ${Math.round(box.height)} px`]
            })
        )
}

// How many lines the action box's row takes: its controls, figures and tokens grouped by top.
function rowLines(page: Page): Promise<number> {
    return actionBox(page)
        .locator('.row')
        .evaluate((row) => {
            const tops = [...row.querySelectorAll('button, input, .payout, .kept, li')]
                .map((element) => element.getBoundingClientRect())
                .filter((box) => box.width > 0)
                .map((box) => box.top)
                .toSorted((a, b) => a - b)
            return tops.filter((top, i) => i === 0 || top - (tops[i - 1] ?? top) > 12).length
        })
}

const slug = (name: string) => name.toLowerCase().replaceAll(' ', '-')

test.describe('every scenario on a desktop', () => {
    test.use({ viewport: { width: 1280, height: 900 } })

    for (const name of SCENARIOS) {
        test(`${name} loads in the harness, whole, without errors`, async ({ page }) => {
            const errors = await openScenario(page, name)
            await expect(page.locator('svg.board')).toHaveCount(1)
            await expectWhole(page)
            await shot(page, `scenario-${slug(name)}`)
            expect(errors).toEqual([])
        })
    }
})

test.describe('every scenario on a 390 × 844 phone', () => {
    test.use(PHONE)

    for (const name of SCENARIOS) {
        test(`${name} loads in the game column, every row on two lines at most, every control 34 px or taller`, async ({
            page
        }) => {
            const errors = await openScenario(page, name)
            await expectWhole(page)
            await expect(page.locator('.status-line')).toBeInViewport({ ratio: 1 })
            expect(await shortControls(page)).toEqual([])
            expect(await rowLines(page)).toBeLessThanOrEqual(2)
            await shot(page, `scenario-${slug(name)}`)
            expect(errors).toEqual([])
        })
    }
})

test.describe('what each scenario shows', () => {
    test.use({ viewport: { width: 1280, height: 900 } })

    test('the initial auction: the MKT’s President’s share, with Pass for a seat that did not open it', async ({
        page
    }) => {
        await openScenario(page, 'Initial auction')
        await expect(band(page)).toHaveText('MKT · President’s share')
        await expect(
            actionBox(page).getByRole('button', { name: 'Pass', exact: true })
        ).toBeVisible()
        await expect(actionBox(page).getByRole('list', { name: 'Bids' }).first()).toBeVisible()
    })

    test('the free first link: the MKT’s links out of McAlester, each ringed Free', async ({
        page
    }) => {
        await openScenario(page, 'Free first link')
        await expect(band(page)).toHaveText('MKT · Build the free first link')
        const rings = page.locator('[data-link]')
        await expect(rings.first()).toBeVisible()
        const labels = await rings.evaluateAll((els) => els.map((el) => el.ariaLabel ?? ''))
        expect(labels.length).toBeGreaterThan(1)
        expect(
            labels.every((label) => label.includes('McAlester') && label.endsWith(' Free'))
        ).toBe(true)
    })

    test('offer stock: Offer a share, then Skip', async ({ page }) => {
        await openScenario(page, 'Offer stock')
        await expect(band(page)).toContainText('· Offer stock')
        const row = actionBox(page).locator('.row').getByRole('button')
        await expect(row).toHaveText(['Offer a share', 'Skip'])
    })

    test('an Offer Stock auction: the President to bid against another seat’s bid', async ({
        page
    }) => {
        await openScenario(page, 'Offer stock auction')
        await expect(band(page)).toContainText('· Offer stock')
        await expect(actionBox(page).getByRole('button', { name: /^Bid \$/ })).toBeVisible()
        const bids = actionBox(page)
            .getByRole('list', { name: 'Bids' })
            .first()
            .getByRole('listitem')
        const labels = await bids.evaluateAll((els) => els.map((el) => el.ariaLabel ?? ''))
        expect(labels.filter((label) => /\$\d+$/.test(label)).length).toBeGreaterThanOrEqual(2)
    })

    test('building with rings: links to build ringed $5 and links to buy ringed Buy', async ({
        page
    }) => {
        await openScenario(page, 'Building with rings')
        await expect(band(page)).toContainText('· Build or buy track')
        await expect(page.locator('[data-link][aria-label$=" $5"]').first()).toBeVisible()
        await expect(page.locator('[data-link][aria-label$=" Buy"]').first()).toBeVisible()
    })

    test('a sale offer: Accept, Counter and Decline; after a counter: Accept, Counter and Withdraw', async ({
        page
    }) => {
        await openScenario(page, 'Sale offer')
        await expect(band(page)).toContainText(/ offers \$\d+ for /)
        const buttons = actionBox(page)
            .locator('.row')
            .getByRole('button', { name: /^[A-Z]/ })
        await expect(buttons.filter({ hasText: /^(Accept|Counter|Decline|Withdraw)/ })).toHaveText([
            /^Accept \$\d+$/,
            /^Counter \$\d+$/,
            'Decline'
        ])
        await openScenario(page, 'Sale counter')
        await expect(band(page)).toContainText(/ counters at \$\d+ · /)
        await expect(buttons.filter({ hasText: /^(Accept|Counter|Decline|Withdraw)/ })).toHaveText([
            /^Accept \$\d+$/,
            /^Counter \$\d+$/,
            'Withdraw'
        ])
    })

    test('pay dividends: three holders or more paid, what is kept, Pay and Skip', async ({
        page
    }) => {
        await openScenario(page, 'Pay dividends')
        await expect(band(page)).toContainText('· Pay dividends')
        expect(await actionBox(page).locator('.payout').count()).toBeGreaterThanOrEqual(3)
        await expect(actionBox(page).locator('.kept')).toHaveText(/^kept \$\d+$/)
        await expect(
            actionBox(page).getByRole('button', { name: /^Pay \$\d+ a share$/ })
        ).toBeVisible()
    })

    test('the Bull Market card’s holder offers first: a button per railroad with an unsold share, and Pass', async ({
        page
    }) => {
        await openScenario(page, 'Bull market offer')
        await expect(band(page)).toHaveText('Bull Market · offer a share')
        await expect(actionBox(page).locator('.band')).toContainText('holds the card')
        const offers = actionBox(page).getByRole('button', { name: /unsold/ })
        expect(await offers.count()).toBeGreaterThanOrEqual(4)
        await expect(
            actionBox(page).getByRole('button', { name: 'Pass', exact: true })
        ).toBeVisible()
    })

    test('a Bull Market share once around: bids in, seats still to bid, the offerer last', async ({
        page
    }) => {
        await openScenario(page, 'Bull market auction')
        await expect(band(page)).toHaveText(/^Bull Market · .+ share$/)
        const bids = actionBox(page)
            .getByRole('list', { name: 'Bids' })
            .first()
            .getByRole('listitem')
        const labels = await bids.evaluateAll((els) => els.map((el) => el.ariaLabel ?? ''))
        expect(labels.filter((label) => / –$/.test(label)).length).toBeGreaterThanOrEqual(1)
        expect(labels.filter((label) => /\$\d+$/.test(label)).length).toBeGreaterThanOrEqual(2)
    })

    test('an unbid Bull Market share: the next offer, the share named unsold in History', async ({
        page
    }) => {
        await openScenario(page, 'Bull market unbid')
        await expect(band(page)).toHaveText('Bull Market · offer a share')
        await page.getByRole('tab', { name: 'History' }).click()
        await expect(page.locator('.history')).toContainText(/unsold|No bid/)
    })

    for (const name of ['Game end cubes', 'Game end shares']) {
        test(`${name}: the winner in the band, every seat ranked by cash`, async ({ page }) => {
            await openScenario(page, name)
            await expect(page.locator('.sp-table .header .turn')).toHaveText('Game over')
            await expect(band(page)).toHaveText(/ wins$/)
            await expect(
                actionBox(page).getByRole('list', { name: 'Final cash' }).getByRole('listitem')
            ).toHaveCount(4)
        })
    }
})
