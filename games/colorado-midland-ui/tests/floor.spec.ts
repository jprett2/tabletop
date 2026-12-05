import { expect, test, type Page } from '@playwright/test'
import type { ColoradoMidlandGameSession } from '../src/lib/model/session.svelte.js'

declare global {
    interface Window {
        cmSession: ColoradoMidlandGameSession
    }
}

// Exposes the session the table's components read, so a spec can play setup through it.
async function exposeSession(page: Page) {
    await page.route('**/model/sessionContext.svelte.ts*', async (route) => {
        const response = await route.fetch()
        const body = await response.text()
        expect(body).toContain('return getContext();')
        await route.fulfill({
            response,
            body: body.replace('return getContext();', 'return window.cmSession = getContext();')
        })
    })
}

function table(page: Page) {
    return page.locator('[data-game-ui="colorado-midland"]')
}

function map(page: Page) {
    return table(page).getByRole('group', { name: 'Map' })
}

async function settle(page: Page) {
    await expect
        .poll(() => page.evaluate(() => !!window.cmSession && !window.cmSession.busy))
        .toBe(true)
}

// A new four-seat hotseat game, set up to Dana's first action choice: Blue first, then each seat
// places its highest claim until the Mine Track is full.
async function openActionChoice(page: Page) {
    await exposeSession(page)
    await page.goto('/')
    await page.getByRole('button', { name: 'New game', exact: true }).click()
    await page.getByPlaceholder('choose a name for your game').fill('Colorado')
    await page
        .getByPlaceholder('optional reproduction seed')
        .fill('0123456789abcdef0123456789abcdef')
    const names = page.getByPlaceholder('player name')
    if ((await names.count()) !== 4) {
        await page.getByRole('button', { name: '4', exact: true }).click()
    }
    await expect(names).toHaveCount(4)
    for (const [index, seat] of ['Rhys', 'Ann', 'Tovah'].entries()) {
        await names.nth(index + 1).fill(seat)
    }
    await page.getByRole('button', { name: 'Create Game', exact: true }).click()
    await expect(map(page)).toBeVisible({ timeout: 30_000 })
    await settle(page)
    await page.evaluate(() => window.cmSession.chooseFirstRailroad('railroad.blue'))
    await settle(page)
    while (await page.evaluate(() => window.cmSession.placingClaim)) {
        await page.evaluate(() =>
            window.cmSession.placeClaim(window.cmSession.claimChoices[0].districtId)
        )
        await settle(page)
    }
    await expect(
        table(page).getByRole('button', { name: 'Build track', exact: true })
    ).toBeVisible()
}

test.describe('at 1280 × 900', () => {
    test.skip(({ isMobile }) => isMobile, 'desktop only')

    test('the map’s frame is at least 520 px tall and the action box at most 110 px on an action choice', async ({
        page
    }) => {
        await openActionChoice(page)
        const frame = await table(page).locator('.board-frame').boundingBox()
        const box = await table(page).locator('.column .action-area').first().boundingBox()
        expect(frame?.height ?? 0).toBeGreaterThanOrEqual(520)
        expect(box?.height ?? Infinity).toBeLessThanOrEqual(110)
    })
})

test.describe('at 390 × 844', () => {
    test.skip(({ isMobile }) => !isMobile, 'phone only')

    test('a Build’s picks are at least 37 px a hex, one whole in view', async ({ page }) => {
        await openActionChoice(page)
        await table(page).getByRole('button', { name: 'Build track', exact: true }).click()
        await settle(page)
        const picks = map(page).locator('g.pick')
        await expect(picks.first()).toBeAttached()
        // The pick whole in the frame nearest its centre, once the zoom has settled.
        const nearest = async () =>
            map(page).evaluate((svg) => {
                const frame = svg.closest('.board-frame')?.getBoundingClientRect()
                if (!frame) return -1
                const centre = { x: frame.x + frame.width / 2, y: frame.y + frame.height / 2 }
                let best = -1
                let distance = Infinity
                svg.querySelectorAll('g.pick polygon.hit').forEach((hex, index) => {
                    const box = hex.getBoundingClientRect()
                    const inside =
                        box.left >= frame.left &&
                        box.right <= frame.right &&
                        box.top >= frame.top &&
                        box.bottom <= frame.bottom
                    const away = Math.hypot(
                        box.x + box.width / 2 - centre.x,
                        box.y + box.height / 2 - centre.y
                    )
                    if (inside && away < distance) {
                        best = index
                        distance = away
                    }
                })
                return best
            })
        await expect.poll(nearest).toBeGreaterThanOrEqual(0)
        const hex = picks.nth(await nearest()).locator('polygon.hit')
        await expect(hex).toBeInViewport({ ratio: 1 })
        await expect
            .poll(async () => (await hex.boundingBox())?.width ?? 0)
            .toBeGreaterThanOrEqual(37)
    })
})
