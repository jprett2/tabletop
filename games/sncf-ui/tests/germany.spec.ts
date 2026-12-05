import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    createGame,
    expectNoRulesText,
    expectNoSidewaysScroll,
    failOnPageErrors,
    map,
    openScenario,
    press,
    session,
    table,
    tokenColour
} from './table.js'

failOnPageErrors()

const NAMES: Record<string, string> = {
    'railroad.red': 'Red',
    'railroad.blue': 'Blue',
    'railroad.green': 'Green',
    'railroad.yellow': 'Yellow',
    'railroad.purple': 'Purple',
    'railroad.black': 'Black'
}

function band(page: Page) {
    return actionArea(page).locator('.band')
}

function undo(page: Page) {
    return table(page).locator('.column').getByRole('button', { name: 'Undo', exact: true })
}

function groups(page: Page) {
    return actionArea(page).locator('.groups > [role="group"]')
}

function rings(page: Page) {
    return map(page).getByRole('button')
}

async function pickStart(page: Page, name: string) {
    await press(
        page,
        actionArea(page)
            .getByRole('group', { name: 'Start', exact: true })
            .getByRole('button', { name, exact: true })
    )
}

test.describe('Germany', () => {
    test('is picked at table creation; the Locomotive’s first turn shows only the Start group', async ({
        page
    }) => {
        await createGame(page, ['Dana', 'Rhys', 'Ann', 'Tovah'], 'map.de')
        expect(await session(page, (s) => s.gameState.mapId)).toBe('map.de')
        await expect(band(page)).toHaveText('Start a railroad')
        await expect(groups(page)).toHaveCount(1)
        await expect(groups(page)).toHaveAttribute('aria-label', 'Start')
        const start = actionArea(page).getByRole('group', { name: 'Start', exact: true })
        await expect(start.getByRole('button')).toHaveText(Object.values(NAMES))
        await expect(actionArea(page).getByRole('group', { name: 'Build' })).toHaveCount(0)
        await expect(actionArea(page).getByRole('group', { name: 'Sell one' })).toHaveCount(0)
        await expect(rings(page)).toHaveCount(0)
        await expect(undo(page)).toHaveCount(0)
        const purple = await session(
            page,
            (s) => s.board.cities.filter((city) => city.colour === 'purple').length
        )
        await expect(table(page).getByRole('region', { name: 'Status' })).toContainText(
            `Round 1 · Purple cities 0 of ${purple}`
        )
        // Nothing on the Railroads panel is gold: no railroad is on the map to build.
        await expect(
            table(page).getByRole('region', { name: 'Railroads' }).getByRole('button')
        ).toHaveCount(0)
        await expectNoSidewaysScroll(page)
        await expectNoRulesText(page)
    })

    test('draws the cities by their points, yellow 1, purple 2, red 3 and blue 4, and Berlin white with an 8; no Paris and no suburbs', async ({
        page
    }) => {
        await createGame(page, ['Dana', 'Rhys', 'Ann', 'Tovah'], 'map.de')
        const cities = await session(page, (s) =>
            s.board.cities.map((city) => ({ id: city.id, hexId: city.hexId, colour: city.colour }))
        )
        const points: Record<string, string> = {
            yellow: '1',
            purple: '2',
            red: '3',
            blue: '4',
            white: '8'
        }
        expect(new Set(cities.map((city) => city.colour))).toEqual(new Set(Object.keys(points)))
        await expect(map(page).locator('g[data-city]')).toHaveCount(cities.length)
        for (const city of cities) {
            await expect(map(page).locator(`g[data-city="${city.id}"] text.badge`)).toHaveText(
                points[city.colour] ?? ''
            )
            await expect(map(page).locator(`polygon[data-hex="${city.hexId}"]`)).toHaveAttribute(
                'fill',
                `var(--sn-city-${city.colour})`
            )
        }
        const berlin = cities.filter((city) => city.colour === 'white')
        expect(berlin).toHaveLength(1)
        await expect(
            map(page).locator('g[data-city]').getByText('Berlin', { exact: true })
        ).toBeVisible()
        await expect(map(page).locator('polygon[data-kind="paris"]')).toHaveCount(0)
        await expect(map(page).locator('polygon[data-kind="suburb"]')).toHaveCount(0)
        await expect(map(page).getByText('Paris', { exact: true })).toHaveCount(0)
    })

    test('a railroad picked to start takes the band in its colour, rings the cities it may start in and dims the rest; Undo takes the pick back', async ({
        page
    }) => {
        await createGame(page, ['Dana', 'Rhys', 'Ann', 'Tovah'], 'map.de')
        const plain = await tokenColour(page, '--sn-band')
        const green = await tokenColour(page, '--sn-railroad-green')
        await expect(band(page)).toHaveCSS('background-color', plain)
        await pickStart(page, 'Green')
        await expect(band(page)).toHaveText('Green · Start in a ringed city')
        await expect(band(page)).toHaveCSS('background-color', green)
        await expect(
            actionArea(page).getByText('Pick a ringed city', { exact: true })
        ).toBeVisible()
        await expect(groups(page)).toHaveCount(0)

        const offered = await session(page, (s) =>
            s.startHexes.map((hexId) => s.board.cityIn(hexId)?.name ?? '')
        )
        expect(offered.length).toBeGreaterThan(0)
        await expect(rings(page)).toHaveCount(offered.length)
        for (const name of offered) {
            await expect(map(page).getByRole('button', { name, exact: true })).toBeAttached()
        }
        // Every hex not ringed lies under the one dim path; a press anywhere else hits nothing.
        await expect(map(page).locator('path.dim')).toHaveCount(1)
        await expect(undo(page)).toBeVisible()

        await press(page, undo(page))
        await expect(band(page)).toHaveText('Start a railroad')
        await expect(rings(page)).toHaveCount(0)
        await expect(map(page).locator('path.dim')).toHaveCount(0)
        await expect(undo(page)).toHaveCount(0)
        expect(await session(page, (s) => s.actions.length)).toBe(0)
    })

    test('starts the picked railroad in the ringed city pressed; the next seat chooses from Start, Build and Sell one', async ({
        page
    }) => {
        await createGame(page, ['Dana', 'Rhys', 'Ann', 'Tovah'], 'map.de')
        const first = await session(page, (s) => s.actingPlayerId)
        await pickStart(page, 'Green')
        const [hexId] = await session(page, (s) => [...s.startHexes])
        await press(page, map(page).locator(`g.pick[data-pick="${hexId}"]`))
        await expect(map(page).locator(`rect[data-railroad="railroad.green"]`)).toHaveCount(1)
        expect(await session(page, (s) => s.actingPlayerId)).not.toBe(first)
        await expect(rings(page)).toHaveCount(0)

        await expect(band(page)).toHaveText('Start a railroad, Build, or Sell and buy')
        await expect(groups(page)).toHaveCount(3)
        await expect(groups(page).nth(0)).toHaveAttribute('aria-label', 'Start')
        await expect(groups(page).nth(1)).toHaveAttribute('aria-label', 'Build')
        await expect(groups(page).nth(2)).toHaveAttribute('aria-label', 'Sell one')
        await expect(
            actionArea(page).getByRole('group', { name: 'Start' }).getByRole('button')
        ).toHaveText(['Red', 'Blue', 'Yellow', 'Purple', 'Black'])
        await expect(
            actionArea(page).getByRole('group', { name: 'Build' }).getByRole('button')
        ).toHaveText(['Green'])
    })

    test('the Germany start or build scenario offers Start, Build and Sell one, gold on the buildable rows only', async ({
        page
    }) => {
        await openScenario(page, 'Germany start or build')
        const offers = await session(page, (s) => ({
            start: s.startChoices.map((id) => id),
            build: s.buildChoices.map((id) => id)
        }))
        expect(offers.start.length).toBeGreaterThanOrEqual(2)
        expect(offers.build.length).toBeGreaterThanOrEqual(2)
        await expect(band(page)).toHaveText('Start a railroad, Build, or Sell and buy')
        await expect(groups(page)).toHaveCount(3)
        await expect(
            actionArea(page).getByRole('group', { name: 'Start' }).getByRole('button')
        ).toHaveText(offers.start.map((id) => NAMES[id] ?? id))
        await expect(
            actionArea(page).getByRole('group', { name: 'Build' }).getByRole('button')
        ).toHaveText(offers.build.map((id) => NAMES[id] ?? id))
        const panel = table(page).getByRole('region', { name: 'Railroads' })
        const gold = await tokenColour(page, '--sn-gold')
        await expect(panel.getByRole('button')).toHaveCount(offers.build.length)
        for (const row of await panel.locator('.row').all()) {
            const pressable = await row.evaluate((element) => element.tagName === 'BUTTON')
            if (pressable) await expect(row).toHaveCSS('border-color', gold)
            else await expect(row).not.toHaveCSS('border-color', gold)
        }
        await expectNoSidewaysScroll(page)
        await expectNoRulesText(page)
    })

    test('the Germany end scenario opens on the end panel, the status line final', async ({
        page
    }) => {
        await openScenario(page, 'Germany end')
        await expect(actionArea(page).getByRole('list', { name: 'Final scores' })).toBeVisible()
        await expect(table(page).getByRole('region', { name: 'Status' })).toContainText('final')
        await expectNoRulesText(page)
    })
})

test.describe('Germany on a phone', () => {
    test.skip(({ isMobile }) => !isMobile, 'phone only')

    test('draws every start ring at least 37 px across, each whole on screen when scrolled to', async ({
        page
    }) => {
        await openScenario(page, 'Germany start or build')
        const [railroadId] = await session(page, (s) => [...s.startChoices])
        await pickStart(page, NAMES[railroadId ?? ''] ?? '')
        await expect(rings(page).first()).toBeVisible()
        await expect
            .poll(() =>
                rings(page).evaluateAll((all) =>
                    Math.min(...all.map((ring) => ring.getBoundingClientRect().width))
                )
            )
            .toBeGreaterThanOrEqual(37)
        for (const ring of await rings(page).all()) {
            await ring.scrollIntoViewIfNeeded()
            await expect(ring).toBeInViewport({ ratio: 1 })
        }
        await expectNoSidewaysScroll(page)
    })
})
