import { expect, test, type Page } from '@playwright/test'
import { Decision, RailroadId } from '@tabletop/texas-pacific'
import {
    boardFrame,
    createGame,
    expectNoAnimation,
    failOnPageErrors,
    map,
    session,
    settle
} from './table.js'

failOnPageErrors()

// Plays the initial auctions through the session: each railroad to the first seat to bid, at the
// smallest bid (Dana opens the GH&H at $12, so it can build three), every other seat passing;
// then Dana, with the GH&H, chooses Track with it.
async function openGhhTrack(page: Page) {
    for (let step = 0; step < 40; step++) {
        const bidding = await session(page, (s) => s.gameState.machineState === 'ShareBidding')
        if (!bidding) break
        await session(page, (s) => {
            const auction = s.auction
            const opened = auction?.seats.some((seat) => seat.bid !== undefined) ?? false
            if (opened || !auction) return s.passBid()
            return s.placeBid(auction.railroadId === 'GHH' ? 12 : auction.smallestBid)
        })
        await settle(page)
    }
    await page.evaluate((track) => window.texasPacificSession.chooseDecision(track), Decision.Track)
    await page.evaluate((ghh) => window.texasPacificSession.chooseTrack(ghh), RailroadId.GHH)
    await settle(page)
}

// The width of a hex on screen: a flat-top hex's corner-to-corner width, 80 map units, at the
// scale the map is drawn.
function hexWidth(page: Page): Promise<number> {
    return map(page).evaluate((svg) =>
        svg instanceof SVGSVGElement
            ? (80 * svg.getBoundingClientRect().width) / svg.viewBox.baseVal.width
            : 0
    )
}

test.describe('the map', () => {
    test('draws every hex, the start cities, Dallas’s tab, the coins and the 22 Ranch markers', async ({
        page
    }) => {
        await createGame(page)
        const layer = map(page).locator('.map-layer')
        await expect(layer.locator('polygon[data-hex]')).toHaveCount(139)
        await expect(layer.locator('[data-ranch-marker]')).toHaveCount(22)
        for (const short of ['GHH', 'KATY', 'MP', 'SP']) {
            await expect(layer.getByText(short, { exact: true })).toHaveCount(1)
        }
        for (const city of ['Galveston', 'Wichita', 'Little Rock', 'New Orleans', 'Dallas']) {
            await expect(layer.getByText(city, { exact: true })).toHaveCount(1)
        }
        await expect(layer.getByText('T&P', { exact: true })).toHaveCount(1)
        await expect(map(page).locator('[data-cube]')).toHaveCount(4)
        await expect(map(page).locator('.ground text')).toHaveText('Gulf of Mexico')
        await expectNoAnimation(page)
    })

    test('rests with the whole map fitted at 1280, filling the frame’s width or height', async ({
        page
    }) => {
        await createGame(page)
        const frame = await boardFrame(page).boundingBox()
        const board = await map(page).boundingBox()
        if (!frame || !board) throw Error('No frame or map')
        expect(board.width).toBeLessThanOrEqual(frame.width + 0.5)
        expect(board.height).toBeLessThanOrEqual(frame.height + 0.5)
        const fills =
            Math.abs(board.width - frame.width) < 1 || Math.abs(board.height - frame.height) < 1
        expect(fills).toBe(true)
    })
})

test.describe('the build picks', () => {
    test('light the hexes the railroad may build into with their costs, dim the rest and zoom to them up to 64 px a hex', async ({
        page
    }) => {
        await createGame(page)
        const restWidth = await hexWidth(page)
        await openGhhTrack(page)
        const targets = await session(page, (s) => s.buildTargets)
        expect(targets.length).toBeGreaterThan(0)
        const picks = map(page).locator('g.pick')
        await expect(picks).toHaveCount(targets.length)
        for (const target of targets) {
            const pick = map(page).locator(`g.pick[data-hex="${target.hexId}"]`)
            await expect(pick).toHaveText(`$${target.cost}`)
        }
        await expect(map(page).locator('path.dim')).toHaveCount(1)
        // The zoom grows hexes up to 64 px where that gains at least 1.1 times; a map already
        // resting near 64 px stays whole.
        if (restWidth * 1.1 <= 64) {
            await expect.poll(() => hexWidth(page)).toBeGreaterThan(restWidth * 1.09)
        } else {
            expect(await hexWidth(page)).toBeCloseTo(restWidth, 0)
        }
        expect(await hexWidth(page)).toBeLessThanOrEqual(64.5)
    })

    test('build a cube where a pick is pressed, outline it, and light the next picks', async ({
        page
    }) => {
        await createGame(page)
        await openGhhTrack(page)
        const [first] = await session(page, (s) => s.buildTargets)
        if (!first) throw Error('No pick')
        await map(page).locator(`g.pick[data-hex="${first.hexId}"]`).click()
        await settle(page)
        await expect(map(page).locator(`[data-cube="GHH"][data-hex="${first.hexId}"]`)).toHaveCount(
            1
        )
        await expect(map(page).locator(`[data-built="${first.hexId}"]`)).toHaveCount(1)
        expect(await session(page, (s) => s.build?.buildsLeft)).toBe(2)
        await expect(map(page).locator(`g.pick[data-hex="${first.hexId}"]`)).toHaveCount(0)
    })
})

test.describe('a city’s name', () => {
    test('prints in the hex until a cube arrives, then shows as a tag on hover and focus', async ({
        page
    }) => {
        await createGame(page)
        await openGhhTrack(page)
        const houston = map(page).locator('g.pick[data-hex="houston"]')
        await expect(houston).toHaveCount(1)
        await expect(map(page).locator('.map-layer').getByText('Houston')).toHaveCount(1)
        await houston.click()
        await settle(page)
        await session(page, (s) => s.endTrack())
        await settle(page)
        await expect(map(page).locator('.map-layer').getByText('Houston')).toHaveCount(0)
        const city = map(page).locator('[data-city="houston"]')
        await expect(city).toHaveAccessibleName('Houston')
        await city.hover()
        await expect(map(page).locator('[data-name-tag="Houston"]')).toHaveCount(1)
        await page.mouse.move(2, 2)
        await expect(map(page).locator('[data-name-tag]')).toHaveCount(0)
        await city.focus()
        await expect(map(page).locator('[data-name-tag="Houston"]')).toHaveCount(1)
    })
})
