import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    createGame,
    expectNoRulesText,
    expectNoSidewaysScroll,
    failOnPageErrors,
    map,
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

// The first ring on the map, pressed as a player would.
async function pressFirstRing(page: Page) {
    const [hexId] = await session(page, (s) => [...s.legalHexes])
    await press(page, map(page).locator(`g.pick[data-pick="${hexId}"]`))
}

test.describe('the action panel', () => {
    test('offers "Build" with a button for each railroad that may build, and "Sell one" with each held colour and its count', async ({
        page
    }) => {
        await createGame(page)
        await expect(band(page)).toHaveText('Build, or Sell and buy')
        const build = actionArea(page).getByRole('group', { name: 'Build', exact: true })
        const sell = actionArea(page).getByRole('group', { name: 'Sell one', exact: true })
        const offers = await session(page, (s) => ({
            build: [...s.buildChoices],
            sell: s.sellChoices.map((choice) => ({ ...choice }))
        }))
        await expect(build.getByRole('button')).toHaveText(offers.build.map((id) => NAMES[id]))
        await expect(sell.getByRole('button')).toHaveCount(offers.sell.length)
        for (const choice of offers.sell) {
            const button = sell.getByRole('button', {
                name: `${NAMES[choice.railroadId]} ${choice.count}`,
                exact: true
            })
            await expect(button).toBeVisible()
            await expect(button).toBeEnabled({ enabled: choice.sellable })
        }
        await expect(undo(page)).toHaveCount(0)
        await expectNoRulesText(page)
    })

    test('builds by the buttons and the rings: the band in the railroad’s colour counts the track left, “End build” from the first track, Undo within the turn', async ({
        page
    }) => {
        await createGame(page)
        const [railroadId] = await session(page, (s) => [...s.buildChoices])
        const name = NAMES[railroadId]
        const plain = await tokenColour(page, '--sn-band')
        const colour = await tokenColour(
            page,
            `--sn-railroad-${railroadId.replace('railroad.', '')}`
        )
        expect(colour).not.toBe(plain)
        await expect(band(page)).toHaveCSS('background-color', plain)
        await press(
            page,
            actionArea(page)
                .getByRole('group', { name: 'Build', exact: true })
                .getByRole('button', { name, exact: true })
        )
        await expect(band(page)).toHaveText(`${name} · Place track (5 left)`)
        await expect(band(page)).toHaveCSS('background-color', colour)
        await expect(actionArea(page).getByText('Pick a ringed hex')).toBeVisible()
        await expect(actionArea(page).getByRole('button', { name: 'End build' })).toHaveCount(0)
        await expect(undo(page)).toBeVisible()

        await pressFirstRing(page)
        expect(await session(page, (s) => s.building)).toBe(true)
        await expect(band(page)).toContainText(`${name} · Place track (4 left)`)
        await expect(band(page)).toHaveCSS('background-color', colour)
        await expect(actionArea(page).getByRole('button', { name: 'End build' })).toBeVisible()
        await expect(map(page).locator('polygon.last-track')).toHaveCount(1)

        await press(page, undo(page))
        await expect(band(page)).toHaveText(`${name} · Place track (5 left)`)
        await expect(actionArea(page).getByRole('button', { name: 'End build' })).toHaveCount(0)

        await pressFirstRing(page)
        const before = await session(page, (s) => s.actingPlayerId)
        await press(page, actionArea(page).getByRole('button', { name: 'End build' }))
        await expect.poll(() => session(page, (s) => s.actingPlayerId)).not.toBe(before)
        await expect(band(page)).toHaveText('Build, or Sell and buy')
        await expect(undo(page)).toHaveCount(0)
    })

    test('sells from the row, then buys from split “1 | 2” buttons, the colour sold greyed with no reason, Undo returning to the row', async ({
        page
    }) => {
        await createGame(page)
        const sale = await session(page, (s) => s.sellChoices.find((c) => c.sellable))
        expect(sale).toBeDefined()
        if (!sale) return
        const sold = NAMES[sale.railroadId]
        const sellButton = actionArea(page)
            .getByRole('group', { name: 'Sell one', exact: true })
            .getByRole('button', { name: `${sold} ${sale.count}`, exact: true })
        await press(page, sellButton)
        await expect(band(page)).toHaveText(`Sold ${sold} · Buy 1 or 2`)
        await expect(undo(page)).toBeVisible()
        const greyed = actionArea(page).getByRole('button', { name: sold, exact: true })
        await expect(greyed).toBeDisabled()
        await expect(actionArea(page).getByRole('button', { name: `${sold} 1` })).toHaveCount(0)
        const choices = await session(page, (s) => s.buyChoices.map((c) => ({ ...c })))
        for (const choice of choices) {
            const named = NAMES[choice.railroadId]
            await expect(
                actionArea(page).getByRole('button', { name: `${named} 1`, exact: true })
            ).toHaveCount(choice.one ? 1 : 0)
            await expect(
                actionArea(page).getByRole('button', { name: `${named} 2`, exact: true })
            ).toHaveCount(choice.two ? 1 : 0)
        }

        await press(page, undo(page))
        await expect(band(page)).toHaveText('Build, or Sell and buy')

        await press(page, sellButton)
        const bought = choices.find((choice) => choice.two)
        expect(bought).toBeDefined()
        if (!bought) return
        const before = await session(page, (s) => s.actingPlayerId)
        await press(
            page,
            actionArea(page).getByRole('button', {
                name: `${NAMES[bought.railroadId]} 2`,
                exact: true
            })
        )
        await expect.poll(() => session(page, (s) => s.actingPlayerId)).not.toBe(before)
        await expect(band(page)).toHaveText('Build, or Sell and buy')
    })
})

test.describe('the building band', () => {
    test('names the city the last track entered and the railroad’s points at its right, and outlines that hex', async ({
        page
    }) => {
        await createGame(page)
        // The railroad that starts in the suburb beside Marseille, on the fixture France.
        const railroadId = await session(page, (s) => s.gameState.track['hex.fr.2-6']?.[0])
        expect(railroadId).toBeDefined()
        if (!railroadId) return
        const name = NAMES[railroadId]
        await press(
            page,
            actionArea(page)
                .getByRole('group', { name: 'Build', exact: true })
                .getByRole('button', { name, exact: true })
        )
        await press(page, map(page).getByRole('button', { name: 'Marseille', exact: true }))
        await expect(band(page)).toContainText(`${name} · Place track (4 left)`)
        await expect(band(page).locator('.aside')).toHaveText(`Marseille +4 · ${name} 4`)
        await expect(map(page).locator('polygon.last-track')).toHaveCount(1)
        await expectNoRulesText(page)
    })
})

test.describe('on a phone', () => {
    test.skip(({ isMobile }) => !isMobile, 'phone only')

    test('stacks the groups, every action button at least 34 px tall and whole on screen when scrolled to, with no sideways scroll', async ({
        page
    }) => {
        await createGame(page)
        const buttons = actionArea(page).getByRole('button')
        const count = await buttons.count()
        expect(count).toBeGreaterThan(0)
        for (let index = 0; index < count; index++) {
            const button = buttons.nth(index)
            await button.scrollIntoViewIfNeeded()
            await expect(button).toBeInViewport({ ratio: 1 })
            expect((await button.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(34)
        }
        const build = await actionArea(page)
            .getByRole('group', { name: 'Build', exact: true })
            .boundingBox()
        const sell = await actionArea(page)
            .getByRole('group', { name: 'Sell one', exact: true })
            .boundingBox()
        expect((sell?.y ?? 0) >= (build?.y ?? 0) + (build?.height ?? 0) - 1).toBe(true)
        await expectNoSidewaysScroll(page)
    })
})
