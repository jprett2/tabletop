import { expect, test, type Page } from '@playwright/test'
import { actionBox, band, playInitialAuctions, progress, shot, startHotseat } from './harness.js'

const PHONE = {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true
}

// The round the status block reads ("Round 1", "Round 1 · Bull Market").
const round = (page: Page) => page.locator('.sp-table .status .round').first()

// What the round showed: links built, dividends paid, the Bull Market's offers and bids.
type Played = { builds: number; dividends: number; offers: number; bids: number }

// Plays round 1 from its first Offer Stock to round 2's: each railroad skips offering stock,
// builds one link where it may and pays the most it can; in the Bull Market the card's holder
// offers a share, the first seat to bid takes it at the lowest bid and every other offer and bid
// is passed.
async function playRoundOne(page: Page): Promise<Played> {
    const played: Played = { builds: 0, dividends: 0, offers: 0, bids: 0 }
    let built = false
    let bidOn = ''
    for (let guard = 0; guard < 120; guard++) {
        const before = await progress(page)
        const title = (await band(page).textContent()) ?? ''
        const box = actionBox(page)
        if (title.endsWith('· Offer stock') && (await round(page).textContent()) === 'Round 2') {
            return played
        }
        if (title.endsWith('· Offer stock')) {
            built = false
            await box.getByRole('button', { name: 'Skip', exact: true }).click()
        } else if (title.endsWith('· Build or buy track')) {
            // Done takes a press once the step's save has landed, and the rings show with it.
            await expect(box.getByRole('button', { name: 'Done', exact: true })).toBeEnabled()
            const ring = page.locator('[data-link][aria-label$=" $5"]').first()
            if (!built && (await ring.count()) > 0) {
                await ring.click()
                built = true
                played.builds++
            } else {
                await box.getByRole('button', { name: 'Done', exact: true }).click()
            }
        } else if (title.endsWith('· Pay dividends')) {
            await box.getByRole('button', { name: /^Pay \$\d+ a share$/ }).click()
            played.dividends++
        } else if (title === 'Bull Market · offer a share') {
            const offer = box.getByRole('button', { name: /unsold/ }).first()
            if (played.offers === 0 && (await offer.count()) > 0) {
                await offer.click()
                played.offers++
            } else {
                await box.getByRole('button', { name: 'Pass', exact: true }).click()
            }
        } else if (title.startsWith('Bull Market · ')) {
            const bid = box.getByRole('button', { name: /^Bid \$\d+$/ })
            // Pass takes a press for every seat once the step's save has landed.
            await expect(box.getByRole('button', { name: 'Pass', exact: true })).toBeEnabled()
            if (bidOn !== title && (await bid.isEnabled())) {
                bidOn = title
                await bid.click()
                played.bids++
            } else {
                await box.getByRole('button', { name: 'Pass', exact: true }).click()
            }
        } else {
            throw new Error(`An unexpected step: ${title}`)
        }
        await expect.poll(() => progress(page)).not.toBe(before)
    }
    throw new Error('Round 1 never ended')
}

// The cubes placed and the shares players hold, as the status block reads them.
async function figures(page: Page): Promise<{ cubes: number; shares: number }> {
    const text = (await page.locator('.sp-table .status .ends').first().textContent()) ?? ''
    const [, cubes, shares] = /Cubes (\d+) of \d+\s*·\s*Shares (\d+) of/.exec(text) ?? []
    return { cubes: Number(cubes), shares: Number(shares) }
}

async function playsARound(page: Page) {
    test.setTimeout(180_000)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await startHotseat(page, 4)
    await expect(round(page)).toHaveText('Initial auctions')
    await shot(page, 'play-initial-auction')

    await playInitialAuctions(page)
    await expect(round(page)).toHaveText('Round 1')
    const start = await figures(page)
    expect(start.shares).toBe(6)
    await shot(page, 'play-offer-stock')

    const played = await playRoundOne(page)
    expect(played.builds).toBeGreaterThanOrEqual(1)
    expect(played.dividends).toBe(6)
    expect(played.offers).toBe(1)
    expect(played.bids).toBe(1)
    const end = await figures(page)
    expect(end.cubes).toBeGreaterThan(start.cubes)
    // The Bull Market share sold.
    expect(end.shares).toBe(start.shares + 1)
    // The card by its holder's chip.
    await expect(
        page
            .getByRole('region', { name: 'Status' })
            .first()
            .getByRole('img', { name: 'Bull Market card' })
    ).toBeVisible()
    await shot(page, 'play-round-two')

    // History holds round 1 and its Bull Market.
    await page.getByRole('tab', { name: 'History' }).click()
    await expect(page.locator('.history')).toContainText('Bull Market')
    await shot(page, 'play-history')
    expect(errors).toEqual([])
}

test.describe('a hotseat game on a desktop', () => {
    test.use({ viewport: { width: 1280, height: 900 } })

    test('plays the initial auctions, round 1 with a build and dividends, and the Bull Market', async ({
        page
    }) => {
        await playsARound(page)
    })
})

test.describe('a hotseat game on a 390 × 844 phone', () => {
    test.use(PHONE)

    test('plays the initial auctions, round 1 with a build and dividends, and the Bull Market', async ({
        page
    }) => {
        await playsARound(page)
    })
})
