import { expect, test } from '@playwright/test'
import {
    boardFrame,
    createGame,
    expectNoRulesText,
    expectReadable,
    failOnPageErrors,
    table
} from './table.js'

failOnPageErrors()

function cards(page: import('@playwright/test').Page) {
    return table(page).getByRole('region', { name: 'Railroads' })
}

test.describe('the railroad cards', () => {
    test('sit in a row under the map at 1280, each with its band, figures and a circle per certificate', async ({
        page
    }) => {
        await createGame(page)
        const row = cards(page)
        await expect(row.locator('[data-railroad]')).toHaveCount(5)
        const frame = await boardFrame(page).boundingBox()
        const box = await row.boundingBox()
        if (!frame || !box) throw Error('No frame or cards')
        expect(box.y).toBeGreaterThanOrEqual(frame.y + frame.height)
        const ghh = row.locator('[data-railroad="GHH"]')
        await expect(ghh).toContainText('GHH')
        await expect(ghh).toContainText('Treasury $')
        await expect(ghh).toContainText('Income $3')
        await expect(ghh).toContainText('Track')
        await expect(ghh.getByRole('img', { name: /^Certificates: / })).toHaveCount(1)
        const tp = row.locator('[data-railroad="TP"]')
        await expect(tp).toContainText('Not open')
        await expect(tp).toContainText('Income $2')
        await expect(tp.locator('svg.unsold')).toHaveCount(3)
        await expectReadable(row)
        await expectNoRulesText(page)
    })

    test('move to the platform’s right pane at 1600 and wider', async ({ page }) => {
        await page.setViewportSize({ width: 1880, height: 900 })
        await createGame(page)
        const pane = cards(page)
        await expect(pane.getByRole('heading', { name: 'Railroads' })).toBeVisible()
        const frame = await boardFrame(page).boundingBox()
        const box = await pane.boundingBox()
        if (!frame || !box) throw Error('No frame or cards')
        expect(box.x).toBeGreaterThanOrEqual(frame.x + frame.width)
    })
})

test.describe('the tracks panels', () => {
    test('sit over the map frame’s corners: the Decisions bottom left, the progress top right', async ({
        page
    }) => {
        await createGame(page)
        const frame = await boardFrame(page).boundingBox()
        const decisions = table(page).getByRole('region', { name: 'Decisions' })
        const progress = table(page).getByRole('region', { name: 'Progress' })
        const low = await decisions.boundingBox()
        const high = await progress.boundingBox()
        if (!frame || !low || !high) throw Error('No frame or panels')
        expect(low.x - frame.x).toBeCloseTo(8, 0)
        expect(frame.y + frame.height - (low.y + low.height)).toBeCloseTo(8, 0)
        expect(frame.x + frame.width - (high.x + high.width)).toBeCloseTo(8, 0)
        expect(high.y - frame.y).toBeCloseTo(8, 0)
        await expect(decisions.getByRole('img', { name: 'Stock, 0 of 3' })).toHaveCount(1)
        await expect(decisions.getByRole('img', { name: 'Ranch, 0 of 4' })).toHaveCount(1)
        await expect(decisions.getByRole('img', { name: 'Track, 0 of 5' })).toHaveCount(1)
        await expect(progress).toContainText('Round 1 of 8 · 0 of 15 ranches taken')
        await expect(progress.getByRole('img', { name: 'Round 1 of 8' })).toHaveCount(1)
        await expect(progress).toContainText(/Ranches on the map\s*22/)
        await expectReadable(decisions)
        await expectReadable(progress)
    })
})
