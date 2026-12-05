import { expect, test, type Locator, type Page } from '@playwright/test'
import type { SncfGameSession } from '../src/lib/model/session.svelte.js'

declare global {
    interface Window {
        snSession: SncfGameSession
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
            body: body.replace('return getContext();', 'return window.snSession = getContext();')
        })
    })
}

export function table(page: Page) {
    return page.locator('[data-game-ui="sncf"]')
}

export function actionArea(page: Page) {
    return table(page).locator('.column .action-area').first()
}

export function map(page: Page) {
    return table(page).getByRole('group', { name: 'Map', exact: true })
}

// Waits until the session has published its state and is not busy with an action.
export async function settle(page: Page) {
    await expect
        .poll(() => page.evaluate(() => !!window.snSession && !window.snSession.busy))
        .toBe(true)
}

// Reads from the session on the page; the reader runs there, so it may use only its argument.
export function session<T>(page: Page, read: (session: SncfGameSession) => T) {
    return page.evaluate<T>(`(${read.toString()})(window.snSession)`)
}

// A new hotseat game in the harness, the seats as named, on the map picked at creation (France
// unless named), so the seat on screen is the one on the clock. The first seat keeps the harness's
// own player name.
export async function createGame(
    page: Page,
    seats: readonly string[] = ['Dana', 'Rhys', 'Ann', 'Tovah'],
    mapId: 'map.fr' | 'map.de' = 'map.fr'
) {
    await exposeSession(page)
    await page.goto('/')
    await page.getByRole('button', { name: 'New game', exact: true }).click()
    await page.getByPlaceholder('choose a name for your game').fill('SNCF')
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
    if (mapId !== 'map.fr') {
        await page.locator('select#map').selectOption(mapId)
    }
    await page.getByRole('button', { name: 'Create Game', exact: true }).click()
    await expect(table(page).getByRole('region', { name: 'Status' })).toBeVisible({
        timeout: 30_000
    })
    await settle(page)
}

// Opens one of the harness's scenarios by the name it is listed under, in hotseat.
export async function openScenario(page: Page, name: string) {
    await exposeSession(page)
    await page.goto('/', { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Scenarios' }).click()
    await page.getByRole('button', { name, exact: true }).click()
    await expect(table(page).getByRole('region', { name: 'Status' })).toBeVisible({
        timeout: 30_000
    })
    await settle(page)
}

// The colour a palette token resolves to inside the title, written as computed styles write it
// ("rgb(…)"), so a spec can compare an element's computed colour with the token it should use.
export function tokenColour(page: Page, token: string) {
    return table(page).evaluate((root, name) => {
        if (getComputedStyle(root).getPropertyValue(name).trim() === '') {
            throw new Error(`no colour token ${name}`)
        }
        const probe = document.createElement('span')
        probe.style.color = `var(${name})`
        root.append(probe)
        const colour = getComputedStyle(probe).color
        probe.remove()
        return colour
    }, token)
}

// Presses a control as a player would: scrolled into view, whole on screen, then clicked.
export async function press(page: Page, target: Locator) {
    await target.scrollIntoViewIfNeeded()
    await expect(target).toBeInViewport({ ratio: 1 })
    await target.click()
    await settle(page)
}

// Nothing in the game column scrolls sideways or sticks out of the screen, and the title does not
// reach past the screen (the columns' own scroller pages between them by design).
export async function expectNoSidewaysScroll(page: Page) {
    const widths = await page.evaluate(() => {
        const column = document.querySelector('[data-game-ui="sncf"] .game-column')
        const box = column?.getBoundingClientRect()
        const root = document.querySelector('[data-game-ui="sncf"]')
        const rootBox = root?.getBoundingClientRect()
        return {
            column: column ? column.scrollWidth - column.clientWidth : -1,
            columnInside: box ? box.right <= window.innerWidth + 0.5 : false,
            title: rootBox ? rootBox.right <= window.innerWidth + 0.5 : false
        }
    })
    // The title itself: the dev harness's own bar above the table is the platform's, and at 375 px
    // its buttons are wider than the screen whatever the title draws.
    expect(widths).toEqual({ column: 0, columnInside: true, title: true })
}

// Nothing in the title's DOM, its titles and labels included, reads as rules or a formula.
export async function expectNoRulesText(page: Page) {
    const found = await table(page).evaluate((shown) => {
        const banned = [
            /÷/,
            /=/,
            /rounded/i,
            /\brules?\b/i,
            /how to/i,
            /\bbecause\b/i,
            /\bscores? (?:double|twice)\b/i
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

// Nothing in the title's DOM is running a CSS animation or transition.
export async function expectNoAnimation(page: Page) {
    const running = await table(page).evaluate((root) =>
        root.getAnimations({ subtree: true }).map((animation) => {
            const target =
                animation.effect instanceof KeyframeEffect ? animation.effect.target : null
            return `${animation.constructor.name} on ${target?.tagName ?? '?'}`
        })
    )
    expect(running).toEqual([])
}
