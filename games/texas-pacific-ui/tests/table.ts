import { expect, test, type Locator, type Page } from '@playwright/test'
import type { TexasPacificGameSession } from '../src/lib/model/session.svelte.js'

declare global {
    interface Window {
        texasPacificSession: TexasPacificGameSession
    }
}

export const SEATS = ['Dana', 'Rhys', 'Ann', 'Tovah'] as const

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
        expect(pageErrors.get(page)).toEqual([])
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
            body: body.replace(
                'return getContext();',
                'return window.texasPacificSession = getContext();'
            )
        })
    })
}

export function table(page: Page) {
    return page.locator('[data-game-ui="texas-pacific"]')
}

export function actionArea(page: Page) {
    return table(page).getByTestId('action-area')
}

export function boardFrame(page: Page) {
    return table(page).getByTestId('board-frame')
}

export function map(page: Page) {
    return table(page).getByRole('group', { name: 'Map' }).first()
}

export function header(page: Page) {
    return table(page).locator('.header .turn')
}

// Waits until the session has published its state and is not busy with an action.
export async function settle(page: Page) {
    await expect
        .poll(() =>
            page.evaluate(() => !!window.texasPacificSession && !window.texasPacificSession.busy)
        )
        .toBe(true)
}

// Reads from the session on the page; the reader runs there, so it may use only its argument.
export function session<T>(page: Page, read: (session: TexasPacificGameSession) => T): Promise<T> {
    return page.evaluate<T>(`(${read.toString()})(window.texasPacificSession)`)
}

// A new hotseat game in the harness, four seats unless others are named, so the seat on screen is
// the one on the clock. The first seat keeps the harness's own player name; the rest are named.
export async function createGame(page: Page, seats: readonly string[] = SEATS) {
    await exposeSession(page)
    await page.goto('/')
    await page.getByRole('button', { name: 'New game', exact: true }).click()
    await page.getByPlaceholder('choose a name for your game').fill('Texas & Pacific')
    await page
        .getByPlaceholder('optional reproduction seed')
        .fill('0123456789abcdef0123456789abcdef')
    const names = page.getByPlaceholder('player name')
    if ((await names.count()) !== seats.length) {
        await page.getByRole('button', { name: String(seats.length), exact: true }).click()
    }
    await expect(names).toHaveCount(seats.length)
    const count = await names.count()
    for (let i = 1; i < count; i++) await names.nth(i).fill(seats[i] ?? `Seat ${i + 1}`)
    await page.getByRole('button', { name: 'Create Game', exact: true }).click()
    await expect(table(page)).toBeVisible({ timeout: 30_000 })
    await settle(page)
}

// The scenarios in src/scenarios, as the harness's Scenarios menu names them.
export const SCENARIOS = [
    'Initial auction',
    'Mid game decision',
    'Track build',
    'Ranch five taken',
    'Texas pacific opening',
    'Go west offered',
    'Gone west',
    'General dividends',
    'Game end',
    'Game end tiebreak',
    'Shared win'
] as const

// Opens one of the harness's scenarios from its Scenarios menu.
export async function openScenario(page: Page, name: (typeof SCENARIOS)[number]) {
    await exposeSession(page)
    await page.goto('/', { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Scenarios' }).click()
    await page.getByRole('button', { name, exact: true }).click()
    await expect(table(page)).toBeVisible({ timeout: 30_000 })
    await settle(page)
}

// Waits until a finger could tap the target where it is: enabled, wholly on screen, the game
// column scrolled to its rest between the two side panes, and the target the element found at
// its centre.
async function expectTappable(target: Locator) {
    await expect(target).toBeEnabled()
    await expect(target).toBeInViewport({ ratio: 1 })
    await expect
        .poll(() =>
            target.evaluate((element) => {
                const scroller = element.closest('.table-scroller')?.getBoundingClientRect()
                const column = element.closest('.game-column')?.getBoundingClientRect()
                const atColumn =
                    !scroller ||
                    !column ||
                    (column.left >= scroller.left - 0.5 && column.right <= scroller.right + 0.5)
                const box = element.getBoundingClientRect()
                const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
                return atColumn && hit !== null && element.contains(hit)
            })
        )
        .toBe(true)
}

// Presses a control the way the device would: a tap on a touch screen, a click otherwise.
export async function press(page: Page, target: Locator) {
    if (test.info().project.use.hasTouch) {
        await expectTappable(target)
        await target.tap()
    } else {
        await target.click()
    }
    await settle(page)
}

export function button(page: Page, name: string | RegExp) {
    return actionArea(page).getByRole('button', {
        name,
        exact: typeof name === 'string'
    })
}

// Plays the initial auctions with the panel's own buttons: each railroad goes to the first seat
// to bid, at the smallest bid, and every other seat passes.
export async function playInitialAuctionsByHand(page: Page) {
    for (let step = 0; step < 40; step++) {
        const state = await session(page, (s) => ({
            bidding: s.gameState.machineState === 'ShareBidding',
            opened: s.auction?.seats.some((seat) => seat.bid !== undefined) ?? false
        }))
        if (!state.bidding) return
        await press(page, state.opened ? button(page, 'Pass') : button(page, /^Bid \$\d+$/))
    }
    throw Error('The initial auctions did not finish')
}

// Nothing in the title's DOM, including titles and labels, reads as rules or a formula.
export async function expectNoRulesText(page: Page) {
    const found = await table(page).evaluate((shown) => {
        const banned = [/÷/, /×(?! ?\d)/, /rounded/i, /\brules?\b/i, /how to/i, /divided/i]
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

// The game column and the page, measured once the session has settled and the platform's table
// scroller has stood still for three frames. From 640 to 655 px (desktop widths, above the phone's
// paged columns) the platform's sidebar and game column, 320 px each with the row's padding, are
// 656 px wide, wider than the scroller, which pages between the sidebar's rest at its start and
// the game column's rest at its end, where the column is whole on screen. A press leaves it at
// either rest or between them. The page is measured where the harness's own top bar fits (390 px
// and wider).
export async function measureAtRest(page: Page) {
    await settle(page)
    const measure = () =>
        page.evaluate(async () => {
            const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
            const column = document.querySelector('[data-game-ui="texas-pacific"] .game-column')
            const scroller = column?.closest('.table-scroller')
            const before = scroller?.scrollLeft
            for (let count = 0; count < 3; count++) await frame()
            const left = scroller?.scrollLeft ?? 0
            const range = scroller ? scroller.scrollWidth - scroller.clientWidth : 0
            const box = column?.getBoundingClientRect()
            const side = scroller?.querySelector('.side-column')?.getBoundingClientRect()
            return {
                still: left === before,
                column: column ? column.scrollWidth - column.clientWidth : -1,
                inside: box ? box.right <= window.innerWidth + 0.5 : false,
                // Only the platform's own two columns make the range: the game column is at its
                // narrowest, the sidebar's width, and runs past the screen by no more than the
                // scroller has left to page toward it.
                betweenRests:
                    !!box &&
                    !!side &&
                    window.innerWidth >= 640 &&
                    range > 0 &&
                    box.width <= side.width + 0.5 &&
                    box.right <= window.innerWidth + range - left + 0.5,
                page:
                    window.innerWidth < 390
                        ? 0
                        : document.documentElement.scrollWidth -
                          document.documentElement.clientWidth
            }
        })
    let widths = await measure()
    await expect
        .poll(async () => {
            widths = await measure()
            return widths.still
        })
        .toBe(true)
    return widths
}

// Nothing in the game column scrolls sideways, and the column is whole on screen or, where the
// platform's two columns are wider than its scroller, the scroller rests at or between their two
// rests. The page does not scroll sideways.
export async function expectNoSidewaysScroll(page: Page) {
    const widths = await measureAtRest(page)
    expect({
        column: widths.column,
        columnAtRest: widths.inside || widths.betweenRests,
        page: widths.page
    }).toEqual({ column: 0, columnAtRest: true, page: 0 })
}

// The ratio WCAG reads between two `rgb()` colours (the contrast of text on its fill).
export function contrastOf(text: string, fill: string): number {
    const luminance = (colour: string) => {
        const [r, g, b] = (colour.match(/[\d.]+/g) ?? []).slice(0, 3).map((part) => {
            const c = Number(part) / 255
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const [light, dark] = [luminance(text), luminance(fill)].sort((a, b) => b - a)
    return (light + 0.05) / (dark + 0.05)
}

// Each piece of HTML text under the roots, a text field's typed value included, with its colour
// and the fill it is drawn on: the nearest box, itself or an ancestor, whose background is not
// transparent. A disabled control's text is exempt, as WCAG has it; text in an SVG is measured by
// its own spec.
export async function expectReadable(roots: Locator) {
    const found = await roots.evaluateAll((all) => {
        const canvas = document.createElement('canvas').getContext('2d', {
            willReadFrequently: true
        })
        const pixel = (colour: string) => {
            if (!canvas) return [0, 0, 0, 0]
            canvas.clearRect(0, 0, 1, 1)
            canvas.fillStyle = colour
            canvas.fillRect(0, 0, 1, 1)
            return [...canvas.getImageData(0, 0, 1, 1).data]
        }
        const rgb = (colour: string) => `rgb(${pixel(colour).slice(0, 3).join(', ')})`
        return all.flatMap((root) =>
            [root, ...root.querySelectorAll('*')].flatMap((element) => {
                const typed =
                    element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement
                        ? element.value.trim()
                        : ''
                const own =
                    typed !== '' ||
                    [...element.childNodes].some(
                        (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()
                    )
                if (!own || element.closest('svg, button:disabled')) return []
                let box: Element | null = element
                let fill = 'rgb(0, 0, 0)'
                while (box) {
                    const background = getComputedStyle(box).backgroundColor
                    if (pixel(background)[3] !== 0) {
                        fill = rgb(background)
                        break
                    }
                    box = box.parentElement
                }
                return [
                    {
                        text: typed || (element.textContent?.trim() ?? ''),
                        colour: rgb(getComputedStyle(element).color),
                        fill
                    }
                ]
            })
        )
    })
    expect(found.length).toBeGreaterThan(0)
    const poor = found
        .filter((entry) => contrastOf(entry.colour, entry.fill) < 4.5)
        .map((entry) => `${entry.text}: ${entry.colour} on ${entry.fill}`)
    expect(poor).toEqual([])
}
