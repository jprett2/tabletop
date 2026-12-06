import { expect, test, type Page } from '@playwright/test'
import { ActionType, RailroadId } from '@tabletop/texas-pacific'
import { act, finishedPosition, openPosition, openedPosition } from './scenario.js'
import {
    actionArea,
    boardFrame,
    button,
    createGame,
    expectNoSidewaysScroll,
    failOnPageErrors,
    map,
    playInitialAuctionsByHand,
    press,
    session,
    table
} from './table.js'

failOnPageErrors()

// The width of a hex on screen: a flat-top hex's corner-to-corner width, 80 map units.
function hexWidth(page: Page): Promise<number> {
    return map(page).evaluate((svg) =>
        svg instanceof SVGSVGElement
            ? (80 * svg.getBoundingClientRect().width) / svg.viewBox.baseVal.width
            : 0
    )
}

test.describe('the table on a phone', () => {
    test('holds the action box and a map of fixed height in the column, with no certificate', async ({
        page
    }) => {
        await createGame(page)
        const frame = await boardFrame(page).boundingBox()
        const box = await actionArea(page).boundingBox()
        if (!frame || !box) throw Error('No frame or action box')
        expect(frame.y).toBeGreaterThan(box.y + box.height)
        expect(frame.height).toBeGreaterThanOrEqual(844 / 2)
        await expect(actionArea(page).locator('.certificate')).toHaveCount(0)
        for (const control of await actionArea(page).getByRole('button').all()) {
            const area = await control.boundingBox()
            expect(area?.height ?? 0).toBeGreaterThanOrEqual(34)
        }
        await expectNoSidewaysScroll(page)
    })

    test('puts the Tracks block above the railroad cards in the right pane', async ({ page }) => {
        await createGame(page)
        const tracks = table(page).getByRole('region', { name: 'Tracks' })
        const railroads = table(page).getByRole('region', { name: 'Railroads' })
        await expect(tracks).toHaveCount(1)
        await expect(railroads.locator('[data-railroad]')).toHaveCount(5)
        const above = await tracks.boundingBox()
        const below = await railroads.boundingBox()
        if (!above || !below) throw Error('No pane blocks')
        expect(below.y).toBeGreaterThan(above.y)
        await expect(table(page).getByRole('region', { name: 'Decisions' })).toHaveCount(0)
    })

    test('draws the build picks at least 37 px a hex, each wholly on screen', async ({ page }) => {
        const position = act(openedPosition(), {
            type: ActionType.ChooseTrack,
            railroadId: RailroadId.GHH
        })
        await openPosition(page, position)
        const picks = map(page).locator('g.pick')
        await expect(picks.first()).toBeVisible()
        await expect.poll(() => hexWidth(page)).toBeGreaterThanOrEqual(37)
        for (const pick of await picks.all()) {
            await expect(pick).toBeInViewport({ ratio: 1 })
        }
    })

    test('never scrolls sideways at 375 px', async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 812 })
        await createGame(page)
        await expectNoSidewaysScroll(page)
    })

    for (const width of [390, 375]) {
        test(`keeps the three Decisions on one row in a box at most 104 px at ${width} px`, async ({
            page
        }) => {
            await page.setViewportSize({ width, height: 844 })
            await openPosition(page, openedPosition())
            const decisions = actionArea(page).locator('button.decision')
            await expect(decisions).toHaveCount(3)
            const tops = await decisions.evaluateAll((all) =>
                all.map((element) => Math.round(element.getBoundingClientRect().top))
            )
            expect(new Set(tops).size).toBe(1)
            const box = await actionArea(page).boundingBox()
            expect(box?.height ?? Infinity).toBeLessThanOrEqual(104)
            await expectNoSidewaysScroll(page)
        })
    }

    test('keeps all six seat tokens on screen inside the action box through the bidding', async ({
        page
    }) => {
        await createGame(page, ['Dana', 'Rhys', 'Ann', 'Tovah', 'Imre', 'Bea'])
        const tokens = actionArea(page).locator('.token')
        await expect(tokens).toHaveCount(6)
        await press(page, button(page, /^Bid \$\d+$/))
        await press(page, button(page, /^Bid \$\d+$/))
        await press(page, button(page, 'Pass'))
        await press(page, button(page, 'Pass'))
        await expect(actionArea(page).locator('.token.passed')).toHaveCount(2)
        const box = await actionArea(page).boundingBox()
        if (!box) throw Error('No action box')
        for (const token of await tokens.all()) {
            await expect(token).toBeInViewport({ ratio: 1 })
            const area = await token.boundingBox()
            if (!area) throw Error('No token')
            expect(area.x).toBeGreaterThanOrEqual(box.x)
            expect(area.y).toBeGreaterThanOrEqual(box.y)
            expect(area.x + area.width).toBeLessThanOrEqual(box.x + box.width)
            expect(area.y + area.height).toBeLessThanOrEqual(box.y + box.height)
        }
        await expectNoSidewaysScroll(page)
    })
})

// A 16-letter name, as the platform allows.
const LONG = 'Maximilianopolis'
const SIX_SEATS = ['Dana', 'Rhys', LONG, 'Tovah', 'Imre', 'Bea']

// Pages the phone's columns to the sidebar, a swipe to the left of the game column.
async function showSidebar(page: Page) {
    await page.evaluate(() => {
        const scroller = document.querySelector('.table-scroller')
        if (scroller) scroller.scrollLeft = 0
    })
    await expect
        .poll(() =>
            table(page)
                .locator('.side-column')
                .evaluate((side) => Math.round(side.getBoundingClientRect().left))
        )
        .toBeGreaterThanOrEqual(0)
}

// Nothing in the sidebar is wider than it or scrolls sideways, and it sits on the screen.
async function expectSidebarFits(page: Page) {
    const fit = await table(page)
        .locator('.side-column')
        .evaluate((side) => {
            const box = side.getBoundingClientRect()
            const wider = [...side.querySelectorAll('*')]
                .filter((element) => {
                    const area = element.getBoundingClientRect()
                    return (
                        area.width > 0 &&
                        (area.right > box.right + 0.5 || area.left < box.left - 0.5)
                    )
                })
                .map((element) => `${element.tagName}.${String(element.className)}`)
            return {
                scroll: side.scrollWidth - side.clientWidth,
                wider,
                onScreen: box.left >= -0.5 && box.right <= window.innerWidth + 0.5
            }
        })
    expect(fit).toEqual({ scroll: 0, wider: [], onScreen: true })
}

// The first build pick wholly on screen.
async function pickOnScreen(page: Page) {
    const picks = map(page).locator('g.pick')
    await expect(picks.first()).toBeVisible()
    const size = page.viewportSize()
    for (const pick of await picks.all()) {
        const box = await pick.boundingBox()
        const inside =
            !!box &&
            !!size &&
            box.x >= 0 &&
            box.y >= 0 &&
            box.x + box.width <= size.width &&
            box.y + box.height <= size.height
        if (inside) return pick
    }
    throw Error('No pick is wholly on screen')
}

function machineState(page: Page) {
    return session(page, (s) => s.gameState.machineState)
}

// The height of every control the title draws: the action box's, the header's and History's.
async function ownControlHeights(page: Page): Promise<number[]> {
    const controls = table(page).locator(
        '.action-area button, .header button, [data-testid="history"] button'
    )
    return Promise.all(
        (await controls.all()).map(async (control) => (await control.boundingBox())?.height ?? 0)
    )
}

test.describe('every action at phone width', () => {
    test('plays a Track, a Stock and a Ranch Decision at 390 × 844, each control tapped where it shows', async ({
        page
    }) => {
        test.setTimeout(120_000)
        await createGame(page)
        await playInitialAuctionsByHand(page)

        // Track: the railroad (the MP, whose treasury pays for more than one build), a lit hex,
        // then End track.
        await press(page, button(page, 'Track, 0 of 5'))
        await press(page, button(page, /^MP/))
        await expect(actionArea(page).getByTestId('band')).toContainText(/Track · 3 builds left/i)
        await press(page, await pickOnScreen(page))
        await expect(actionArea(page).getByTestId('band')).toContainText(/2 builds left/i)
        await press(page, button(page, 'End track'))
        await expect.poll(() => machineState(page)).toBe('ChoosingDecision')

        // Stock: a certificate, the opening bid, then every other seat passes.
        await press(page, button(page, 'Stock, 0 of 3'))
        await press(
            page,
            actionArea(page)
                .getByRole('button', { name: /min \$\d+/ })
                .first()
        )
        await press(page, button(page, /^Bid \$\d+$/))
        for (let step = 0; step < 6 && (await machineState(page)) === 'ShareBidding'; step++) {
            await press(page, button(page, 'Pass'))
        }
        await expect.poll(() => machineState(page)).toBe('ChoosingDecision')

        // Ranch: Take no ranch.
        await press(page, button(page, /^Ranch, \d of 4$/))
        await press(page, button(page, 'Take no ranch'))
        await expect(actionArea(page).getByTestId('band')).toHaveText('Pick an action')
        await expectNoSidewaysScroll(page)
    })

    test('every control the title draws is at least 34 px tall', async ({ page }) => {
        await createGame(page)
        expect((await ownControlHeights(page)).length).toBeGreaterThan(0)
        expect(Math.min(...(await ownControlHeights(page)))).toBeGreaterThanOrEqual(34)
        await playInitialAuctionsByHand(page)
        expect(Math.min(...(await ownControlHeights(page)))).toBeGreaterThanOrEqual(34)
        await press(page, button(page, 'Track, 0 of 5'))
        await press(page, button(page, /^GHH/))
        expect(Math.min(...(await ownControlHeights(page)))).toBeGreaterThanOrEqual(34)
        await showSidebar(page)
        await table(page).getByRole('tab', { name: 'History' }).click()
        await expect(table(page).getByTestId('history').getByRole('button').first()).toBeVisible()
        expect(Math.min(...(await ownControlHeights(page)))).toBeGreaterThanOrEqual(34)
    })
})

for (const width of [390, 375]) {
    test.describe(`the sidebar page at ${width} px`, () => {
        test('fits the Players, History and Chat tabs with six seats and a long name, nothing scrolling sideways', async ({
            page
        }) => {
            await page.setViewportSize({ width, height: 844 })
            await createGame(page, SIX_SEATS)
            await playInitialAuctionsByHand(page)
            await showSidebar(page)
            await table(page).getByRole('tab', { name: 'Players' }).click()
            await expect(table(page).locator('section.player')).toHaveCount(6)
            await expectSidebarFits(page)
            await table(page).getByRole('tab', { name: 'History' }).click()
            await expect(table(page).getByTestId('history')).toBeVisible()
            await expectSidebarFits(page)
            await table(page).getByRole('tab', { name: 'Chat' }).click()
            await expectSidebarFits(page)
        })

        test('keeps a 16-letter name on one line on its card, named in full, and ends it in “…” in the end panel', async ({
            page
        }) => {
            await page.setViewportSize({ width, height: 844 })
            const longId = LONG.toLowerCase()
            await openPosition(
                page,
                finishedPosition({ dana: 40, rhys: 30, [longId]: 92, tovah: 20 }, () => {}, [
                    'Dana',
                    'Rhys',
                    LONG,
                    'Tovah'
                ])
            )
            const box = actionArea(page).getByTestId('game-end').getByRole('listitem').first()
            await expect(box).toHaveAccessibleName(`1. ${LONG} $92`)
            const name = box.locator('.name')
            await expect(name).toHaveCSS('text-overflow', 'ellipsis')
            const cut = await name.evaluate((element) => ({
                lines: element.getClientRects().length,
                cut: element.scrollWidth > element.clientWidth
            }))
            expect(cut).toEqual({ lines: 1, cut: true })
            await expectNoSidewaysScroll(page)

            await showSidebar(page)
            await table(page).getByRole('tab', { name: 'Players' }).click()
            const card = table(page).getByRole('region', { name: LONG })
            await expect(card).toHaveCount(1)
            const head = await card.locator('.head').evaluate((element) => {
                const name = element.querySelector('.name')?.getBoundingClientRect()
                const cash = element.querySelector('.cash')?.getBoundingClientRect()
                return {
                    oneLine: !!name && !!cash && Math.abs(name.top - cash.top) < 8,
                    clear: !!name && !!cash && name.right <= cash.left
                }
            })
            expect(head).toEqual({ oneLine: true, clear: true })
            await expectSidebarFits(page)
        })

        test('shows the end panel two boxes to a row, the map still in the column', async ({
            page
        }) => {
            await page.setViewportSize({ width, height: 844 })
            await openPosition(page, finishedPosition({ dana: 92, rhys: 53, ann: 55, tovah: 68 }))
            const boxes = actionArea(page).getByTestId('game-end').getByRole('listitem')
            await expect(boxes).toHaveCount(4)
            const tops = await boxes.evaluateAll((all) =>
                all.map((element) => Math.round(element.getBoundingClientRect().top))
            )
            expect(new Set(tops).size).toBe(2)
            await expect(boardFrame(page)).toBeInViewport()
            await expectNoSidewaysScroll(page)
        })
    })
}
