import { expect, test, type Page } from '@playwright/test'
import { createGame, failOnPageErrors, map, table } from './table.js'

failOnPageErrors()

// The hexes whose drawn box the margin panel's drawn box overlaps.
function hexesUnderPanel(page: Page) {
    return map(page).evaluate((svg) => {
        const panel = svg.querySelector('[data-margin-panel] rect')?.getBoundingClientRect()
        if (!panel) return ['no panel']
        return [...svg.querySelectorAll('polygon.hex')].flatMap((hex, index) => {
            const box = hex.getBoundingClientRect()
            const apart =
                box.right <= panel.left ||
                panel.right <= box.left ||
                box.bottom <= panel.top ||
                panel.bottom <= box.top
            return apart ? [] : [String(index)]
        })
    })
}

test.describe('the margin panel', () => {
    test.skip(({ isMobile }) => isMobile, 'desktop only')

    test('covers no hex at the desktop fit, in the classic look and the atlas', async ({
        page
    }) => {
        await createGame(page)
        expect(await hexesUnderPanel(page)).toEqual([])
        await table(page).getByRole('button', { name: 'Board look: classic' }).click()
        await expect(table(page).getByRole('button', { name: 'Board look: atlas' })).toBeVisible()
        expect(await hexesUnderPanel(page)).toEqual([])
    })

    test('holds every seat’s locomotive in the Expand box at the start, and the build limit at 3', async ({
        page
    }) => {
        await createGame(page)
        const expand = map(page).getByRole('group', { name: 'Expand', exact: true })
        await expect(
            expand.getByRole('img', { name: /’s locomotive$|'s locomotive$/ })
        ).toHaveCount(4)
        for (const space of ['Start', 'Merge', 'Purchase']) {
            await expect(
                map(page)
                    .getByRole('group', { name: space, exact: true })
                    .getByRole('img', { name: /locomotive/ })
            ).toHaveCount(0)
        }
        await expect(map(page).getByRole('img', { name: 'Build limit 3' })).toBeVisible()
        await expect(
            map(page).locator('[data-margin-panel] [data-current="true"]')
        ).toHaveAttribute('data-limit', '3')
    })
})
