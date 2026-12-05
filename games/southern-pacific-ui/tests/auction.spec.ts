import { expect, test, type Page } from '@playwright/test'
import { actionBox, startHotseat } from './harness.js'

// Dana opens the SP's initial auction at $0, so Rhys is to bid and may pass.
async function openFirstAuction(page: Page) {
    await startHotseat(page, 4)
    const box = actionBox(page)
    await expect(box.getByRole('button', { name: 'Pass', exact: true })).toHaveCount(0)
    await box.getByRole('button', { name: 'Bid $0', exact: true }).click()
    await expect(box.getByRole('button', { name: 'Pass', exact: true })).toBeVisible()
}

test.describe('the auction row on a desktop', () => {
    test.use({ viewport: { width: 1280, height: 900 } })

    test('shows the certificate, then the stepper, Bid and Pass, then the tokens in bidding order', async ({
        page
    }) => {
        await openFirstAuction(page)
        const box = actionBox(page)
        const certificate = box.getByRole('img', { name: 'Southern Pacific President’s share' })
        await expect(certificate).toBeVisible()
        const tokens = box.getByRole('list', { name: 'Bids' }).getByRole('listitem')
        await expect
            .poll(() => tokens.evaluateAll((els) => els.map((el) => el.ariaLabel)))
            .toEqual([
                expect.stringMatching(/ \$0$/),
                expect.stringMatching(/ –$/),
                expect.stringMatching(/ –$/),
                expect.stringMatching(/ –$/)
            ])
        await expect(tokens.nth(1)).toHaveClass(/to-bid/)
        await expect(tokens.nth(0)).toHaveClass(/high/)

        // From the left: certificate, stepper, Bid, Pass, tokens.
        const left = async (locator: ReturnType<typeof box.locator>) =>
            (await locator.boundingBox())?.x ?? Number.NaN
        const order = [
            await left(certificate),
            await left(box.getByRole('spinbutton')),
            await left(box.getByRole('button', { name: /^Bid \$/ })),
            await left(box.getByRole('button', { name: 'Pass', exact: true })),
            await left(tokens.first())
        ]
        expect(order).toEqual([...order].sort((a, b) => a - b))
        expect(order[0]).toBeLessThan(400)
    })
})

test.describe('the auction row on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 } })

    test('leaves the certificate out and puts the tokens, circle and bid only, in the band', async ({
        page
    }) => {
        await openFirstAuction(page)
        const box = actionBox(page)
        await expect(box.getByRole('img', { name: /share$/ })).toBeHidden()
        const inBand = box.locator('.band').getByRole('list', { name: 'Bids' })
        await expect(inBand).toBeVisible()
        await expect(inBand.locator('.bid')).toHaveText(['$0', '–', '–', '–'])
        await expect(inBand.locator('.name')).toHaveCount(0)
        await expect(box.locator('.row').getByRole('list', { name: 'Bids' })).toBeHidden()
        await expect(box.locator('.band .aside')).toBeHidden()
    })
})
