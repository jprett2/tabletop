import { expect, test, type Locator, type Page } from '@playwright/test'
import type { GulfMobileOhioGameSession } from '../src/lib/model/session.svelte.js'

// The table's Playwright helpers, after Colorado Midland's.

declare global {
    interface Window {
        gmoSession: GulfMobileOhioGameSession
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
export async function exposeSession(page: Page) {
    await page.route('**/model/sessionContext.svelte.ts*', async (route) => {
        const response = await route.fetch()
        const body = await response.text()
        expect(body).toContain('return getContext();')
        await route.fulfill({
            response,
            body: body.replace('return getContext();', 'return window.gmoSession = getContext();')
        })
    })
}

export function table(page: Page) {
    return page.locator('[data-game-ui="gulf-mobile-ohio"]')
}

export function actionArea(page: Page) {
    return table(page).locator('.column .action-area').first()
}

export function map(page: Page) {
    return table(page).getByRole('group', { name: 'Map' })
}

// Waits until the session has published its state and is not busy with an action.
export async function settle(page: Page) {
    await expect
        .poll(() => page.evaluate(() => !!window.gmoSession && !window.gmoSession.busy))
        .toBe(true)
}

// Reads from the session on the page; the reader runs there, so it may use only its argument.
export function session<T>(page: Page, read: (session: GulfMobileOhioGameSession) => T) {
    return page.evaluate<T>(`(${read.toString()})(window.gmoSession)`)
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
// does not scroll sideways. Below 390 px the harness's own top bar, outside the title, is wider
// than the window; there `{ page: 'title' }` measures the page by the title's root instead: the
// root inside the window, spilling nothing past its own width.
export async function expectNoSidewaysScroll(page: Page, { page: measure = 'document' } = {}) {
    const widths = await page.evaluate((byTitle) => {
        const root = document.querySelector('[data-game-ui="gulf-mobile-ohio"]')
        const column = root?.querySelector('.column')
        const box = column?.getBoundingClientRect()
        const right = window.innerWidth + 0.5
        const rootInside = (root?.getBoundingClientRect().right ?? Infinity) <= right
        return {
            column: column ? column.scrollWidth - column.clientWidth : -1,
            columnInside: box ? box.right <= right : false,
            page: byTitle
                ? root && rootInside
                    ? root.scrollWidth - root.clientWidth
                    : -1
                : document.documentElement.scrollWidth - document.documentElement.clientWidth
        }
    }, measure === 'title')
    expect(widths).toEqual({ column: 0, columnInside: true, page: 0 })
}

// Nothing in the title's DOM, its titles and labels included, reads as rules or a formula.
export async function expectNoRulesText(page: Page) {
    const found = await table(page).evaluate((shown) => {
        const banned = [
            /÷/,
            /=/,
            // A product; a count ("SC ×3") is a figure, as History tells a build.
            /\d\s*×\s*\d/,
            /rounded/i,
            /\brules?\b/i,
            /how to/i,
            /\bbecause\b/i,
            /\bblocked\b/i,
            /\bcannot\b/i
        ]
        const texts = [
            shown.textContent ?? '',
            ...[...shown.querySelectorAll('[title], [aria-label]')].flatMap((element) => [
                element.getAttribute('title') ?? '',
                element.getAttribute('aria-label') ?? ''
            ])
        ]
        return texts.flatMap((text) =>
            banned.filter((pattern) => pattern.test(text)).map((pattern) => String(pattern))
        )
    })
    expect(found).toEqual([])
}
