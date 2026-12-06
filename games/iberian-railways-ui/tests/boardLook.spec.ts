import { expect, test } from '@playwright/test'
import { createGame, failOnPageErrors, map, table } from './table.js'

failOnPageErrors()

test('the board look button switches the classic board to the atlas and back, beside the zoom controls', async ({
    page,
    isMobile
}) => {
    await createGame(page)
    const look = table(page).getByRole('button', { name: 'Board look: classic' })
    await expect(look).toBeVisible()
    if (!isMobile) await expect(look).toHaveText('Classic')
    await expect(map(page).getByText('Atlantic Ocean')).toHaveCount(0)
    await expect(map(page)).toHaveAttribute('data-look', 'classic')

    const zoom = await table(page).getByRole('button', { name: 'Zoom in' }).first().boundingBox()
    const button = await look.boundingBox()
    expect(Math.abs((button?.y ?? 0) - (zoom?.y ?? 0))).toBeLessThan(12)
    expect(button?.x ?? 0).toBeGreaterThan(zoom?.x ?? 0)
    expect(button?.height ?? 0).toBeGreaterThanOrEqual(34)

    await look.click()
    const atlas = table(page).getByRole('button', { name: 'Board look: atlas' })
    await expect(atlas).toBeVisible()
    await expect(map(page)).toHaveAttribute('data-look', 'atlas')
    for (const name of ['Atlantic Ocean', 'Bay of Biscay', 'Mediterranean Sea', 'France']) {
        await expect(map(page).getByText(name, { exact: true })).toHaveCount(1)
    }
    // The same hexes, bars and Madrid in both looks.
    expect(await map(page).locator('polygon.hex').count()).toBe(176)
    expect(await map(page).locator('[data-bar]').count()).toBe(49)
    await expect(map(page).getByText('MADRID', { exact: true })).toHaveCount(1)

    await atlas.click()
    await expect(table(page).getByRole('button', { name: 'Board look: classic' })).toBeVisible()
    await expect(map(page).getByText('Atlantic Ocean')).toHaveCount(0)
})
