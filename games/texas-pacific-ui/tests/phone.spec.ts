import { expect, test, type Page } from '@playwright/test'
import { ActionType, RailroadId } from '@tabletop/texas-pacific'
import { act, openPosition, openedPosition } from './scenario.js'
import {
    actionArea,
    boardFrame,
    button,
    createGame,
    expectNoSidewaysScroll,
    failOnPageErrors,
    map,
    press,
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
