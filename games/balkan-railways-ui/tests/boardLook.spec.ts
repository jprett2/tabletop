import { expect, test } from '@playwright/test'
import { createGame, failOnPageErrors, map, table } from './table.js'

failOnPageErrors()

test('the board look button switches the classic board to the atlas and back, beside the zoom controls', async ({
    page
}) => {
    await createGame(page)
    const look = table(page).getByRole('button', { name: 'Board look: classic' })
    await expect(look).toBeVisible()
    await expect(look).toHaveText('Classic')
    await expect(map(page).getByText('Adriatic Sea')).toHaveCount(0)

    const zoom = await table(page).getByRole('button', { name: 'Zoom in' }).first().boundingBox()
    const button = await look.boundingBox()
    expect(Math.abs((button?.y ?? 0) - (zoom?.y ?? 0))).toBeLessThan(12)
    expect(button?.x ?? 0).toBeGreaterThan(zoom?.x ?? 0)
    expect(button?.height ?? 0).toBeGreaterThanOrEqual(34)

    await look.click()
    const atlas = table(page).getByRole('button', { name: 'Board look: atlas' })
    await expect(atlas).toHaveText('Atlas')
    for (const sea of ['Adriatic Sea', 'Black Sea', 'Aegean Sea']) {
        await expect(map(page).getByText(sea)).toHaveCount(1)
    }
    expect(await map(page).locator('polygon.hex').count()).toBe(235)

    await atlas.click()
    await expect(table(page).getByRole('button', { name: 'Board look: classic' })).toBeVisible()
    await expect(map(page).getByText('Adriatic Sea')).toHaveCount(0)
})
