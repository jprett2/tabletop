import { expect, test } from '@playwright/test'
import {
    createGame,
    expectNoAnimation,
    expectNoRulesText,
    failOnPageErrors,
    map,
    press,
    session,
    settle
} from './table.js'

failOnPageErrors()

// Dana picks the first railroad she may build: the map shows its rings.
async function startBuild(page: Parameters<typeof settle>[0]) {
    await page.evaluate(() => window.snSession.chooseBuild(window.snSession.buildChoices[0]))
    await settle(page)
    await expect(map(page).locator('g.pick').first()).toBeAttached()
}

test.describe('the board', () => {
    test('draws the fixture France from the state: every hex, Paris, the cities with badge and name, the heavy line, and each railroad’s cube', async ({
        page
    }) => {
        await createGame(page)
        const counts = await session(page, (s) => ({
            hexes: s.board.hexes.length,
            cities: s.board.cities.length,
            heavy: s.board.impassable.length,
            cubes: Object.values(s.gameState.track).flat().length
        }))
        await expect(map(page).locator('polygon[data-hex]')).toHaveCount(counts.hexes)
        await expect(map(page).locator('polygon[data-kind="paris"]')).toHaveCount(1)
        await expect(map(page).locator('polygon[data-kind="suburb"]')).toHaveCount(6)
        await expect(map(page).locator('g[data-city]')).toHaveCount(counts.cities)
        await expect(map(page).locator('g[data-city]').getByText('Marseille')).toBeVisible()
        await expect(map(page).getByText('Paris', { exact: true })).toBeVisible()
        expect(counts.heavy).toBeGreaterThan(0)
        await expect(map(page).locator('path.heavy')).toHaveCount(1)
        await expect(map(page).locator('rect[data-railroad]')).toHaveCount(counts.cubes)
        await expect(map(page).getByRole('button')).toHaveCount(0)
    })

    test('makes the rings the only presses on the map while building, every other hex dimmed, with no filter, mask, gradient or animation', async ({
        page
    }) => {
        await createGame(page)
        await startBuild(page)
        const legal = await session(page, (s) => [...s.legalHexes])
        expect(legal.length).toBeGreaterThan(0)
        await expect(map(page).getByRole('button')).toHaveCount(legal.length)
        await expect(map(page).locator('path.dim')).toHaveCount(1)
        const board = await map(page).evaluate((svg) => {
            const effects = svg.querySelectorAll(
                'filter, mask, linearGradient, radialGradient, pattern, animate, animateTransform'
            ).length
            const styled = [...svg.querySelectorAll('*')].filter((element) => {
                const style = getComputedStyle(element)
                return style.filter !== 'none' || style.mask !== 'none' || style.opacity !== '1'
            }).length
            // A press anywhere on a hex that is not ringed lands on nothing that takes it.
            const unringed = [...svg.querySelectorAll('polygon[data-hex]')].filter(
                (hex) => !svg.querySelector(`g.pick[data-pick="${hex.getAttribute('data-hex')}"]`)
            )
            const pressable = unringed.filter((hex) => {
                const box = hex.getBoundingClientRect()
                const target = document.elementFromPoint(
                    box.x + box.width / 2,
                    box.y + box.height / 2
                )
                return target?.closest('[role="button"], button, a') !== null
            }).length
            return { effects, styled, pressable, unringed: unringed.length }
        })
        expect(board.unringed).toBeGreaterThan(0)
        expect(board).toMatchObject({ effects: 0, styled: 0, pressable: 0 })
        await expectNoAnimation(page)
        await expectNoRulesText(page)
    })

    test('places a track when a ring is pressed', async ({ page }) => {
        await createGame(page)
        await startBuild(page)
        const before = await session(page, (s) => Object.values(s.gameState.track).flat().length)
        const [hexId] = await session(page, (s) => [...s.legalHexes])
        await press(page, map(page).locator(`g.pick[data-pick="${hexId}"]`))
        await expect
            .poll(() => session(page, (s) => Object.values(s.gameState.track).flat().length))
            .toBe(before + 1)
    })
})

test.describe('the zoom controls on a desktop', () => {
    test.skip(({ isMobile }) => isMobile, 'desktop only')

    for (const mapId of ['map.fr', 'map.de'] as const) {
        test(`sit clear of every hex at rest: ${mapId}`, async ({ page }) => {
            await createGame(page, ['Dana', 'Rhys', 'Ann', 'Tovah'], mapId)
            const controls = page
                .getByRole('button', { name: 'Zoom in', exact: true })
                .locator('..')
            await expect(controls).toBeVisible()
            await expect
                .poll(async () => {
                    const box = await controls.boundingBox()
                    if (!box) return -1
                    return map(page)
                        .locator('polygon[data-hex]')
                        .evaluateAll(
                            (hexes, bar) =>
                                hexes.filter((hex) => {
                                    const r = hex.getBoundingClientRect()
                                    return (
                                        r.left < bar.x + bar.width &&
                                        r.right > bar.x &&
                                        r.top < bar.y + bar.height &&
                                        r.bottom > bar.y
                                    )
                                }).length,
                            box
                        )
                })
                .toBe(0)
        })
    }
})

test.describe('at 390 × 844', () => {
    test.skip(({ isMobile }) => !isMobile, 'phone only')

    test('a build’s rings are at least 37 px a hex, each whole in view when scrolled to', async ({
        page
    }) => {
        await createGame(page)
        await startBuild(page)
        const rings = map(page).locator('g.pick polygon.hit')
        const count = await rings.count()
        expect(count).toBeGreaterThan(0)
        for (let index = 0; index < count; index++) {
            const ring = rings.nth(index)
            await ring.scrollIntoViewIfNeeded()
            await expect(ring).toBeInViewport({ ratio: 1 })
            expect((await ring.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(37)
        }
    })
})
