import { expect, test, type Locator, type Page } from '@playwright/test'
import type { IberianRailwaysGameSession } from '../src/lib/model/session.svelte.js'

declare global {
    interface Window {
        brSession: IberianRailwaysGameSession
    }
}

const pageErrors = new WeakMap<Page, string[]>()

// Every spec of the file fails on a page error or a console error.
export function failOnPageErrors() {
    test.beforeEach(({ page }) => {
        const errors: string[] = []
        pageErrors.set(page, errors)
        page.on('pageerror', (error) => errors.push(error.message))
        page.on('console', (message) => {
            if (message.type() === 'error') errors.push(message.text())
        })
    })

    test.afterEach(({ page }) => {
        expect(pageErrors.get(page) ?? []).toEqual([])
    })
}

// Exposes the session the table's components read, so a spec can read the state it shows.
async function exposeSession(page: Page) {
    await page.route('**/model/sessionContext.svelte.ts*', async (route) => {
        const response = await route.fetch()
        const body = await response.text()
        expect(body).toContain('return getContext();')
        await route.fulfill({
            response,
            body: body.replace('return getContext();', 'return window.brSession = getContext();')
        })
    })
}

export function table(page: Page) {
    return page.locator('[data-game-ui="iberian-railways"]')
}

export function actionArea(page: Page) {
    return table(page).locator('.column .action-area').first()
}

export function boardFrame(page: Page) {
    return table(page).locator('.column .board-frame').first()
}

export function map(page: Page) {
    return table(page).getByRole('group', { name: 'Map' }).first()
}

// Waits until the session has published its state and is not busy with an action.
export async function settle(page: Page) {
    await expect
        .poll(() => page.evaluate(() => !!window.brSession && !window.brSession.busy))
        .toBe(true)
}

// Reads from the session on the page; the reader runs there, so it may use only its argument.
export function session<T>(page: Page, read: (session: IberianRailwaysGameSession) => T) {
    return page.evaluate<T>(`(${read.toString()})(window.brSession)`)
}

// A new hotseat game in the harness, the seats as named, so the seat on screen is the one on the
// clock. The first seat keeps the harness's own player name.
export async function createGame(
    page: Page,
    seats: readonly string[] = ['Dana', 'Rhys', 'Ann', 'Tovah']
) {
    await exposeSession(page)
    await page.goto('/')
    await page.getByRole('button', { name: 'New game', exact: true }).click()
    await page.getByPlaceholder('choose a name for your game').fill('Iberia')
    await page
        .getByPlaceholder('optional reproduction seed')
        .fill('0123456789abcdef0123456789abcdef')
    const names = page.getByPlaceholder('player name')
    if ((await names.count()) !== seats.length) {
        await page.getByRole('button', { name: String(seats.length), exact: true }).click()
    }
    await expect(names).toHaveCount(seats.length)
    for (let index = 1; index < seats.length; index++) {
        await names.nth(index).fill(seats[index] ?? `Seat ${index + 1}`)
    }
    await page.getByRole('button', { name: 'Create Game', exact: true }).click()
    await expect(map(page)).toBeVisible({ timeout: 30_000 })
    await settle(page)
}

// Opens one of the harness's scenarios by the name it is listed under, in hotseat.
export async function openScenario(page: Page, name: string) {
    await exposeSession(page)
    await page.goto('/', { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Scenarios' }).click()
    await page.getByRole('button', { name, exact: true }).click()
    await expect(map(page)).toBeVisible({ timeout: 30_000 })
    await settle(page)
}

// Presses a control as a player would: scrolled into view, whole on screen, then clicked.
export async function press(page: Page, target: Locator) {
    await target.scrollIntoViewIfNeeded()
    await expect(target).toBeInViewport({ ratio: 1 })
    await target.click()
    await settle(page)
}

// Nothing in the game column scrolls sideways or sticks out of the screen, and the page itself
// does not scroll sideways (the columns' own scroller pages between them by design).
export async function expectNoSidewaysScroll(page: Page) {
    const widths = await page.evaluate(() => {
        const column = document.querySelector('[data-game-ui="iberian-railways"] .column')
        const box = column?.getBoundingClientRect()
        return {
            column: column ? column.scrollWidth - column.clientWidth : -1,
            columnInside: box ? box.right <= window.innerWidth + 0.5 : false,
            page: document.documentElement.scrollWidth - document.documentElement.clientWidth
        }
    })
    expect(widths).toEqual({ column: 0, columnInside: true, page: 0 })
}

// The harness's own top bar, which the site does not have, is wider than a 375 px screen and
// would widen a phone's page; clipped, the table is laid out and measured at the phone's width.
export async function clipHarnessBar(page: Page) {
    await page.addInitScript(() => {
        const style = document.createElement('style')
        style.textContent = 'nav { max-width: 100vw; overflow: hidden; }'
        document.addEventListener('DOMContentLoaded', () => document.head.append(style))
    })
}
