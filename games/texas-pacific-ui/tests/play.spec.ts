import { expect, test, type Page } from '@playwright/test'
import { Decision } from '@tabletop/texas-pacific'
import {
    actionArea,
    button,
    createGame,
    expectNoRulesText,
    expectNoSidewaysScroll,
    failOnPageErrors,
    map,
    playInitialAuctionsByHand,
    press,
    session,
    settle,
    table
} from './table.js'

failOnPageErrors()

// Runs at 1280 on a desktop and at 390 on a phone with touch, where every press is a tap on a
// control wholly on screen.

function machineState(page: Page) {
    return session(page, (s) => s.gameState.machineState)
}

function trackCount(page: Page) {
    return session(page, (s) =>
        s.gameState.railroads.reduce((sum, railroad) => sum + railroad.track.length, 0)
    )
}

function roundsPaid(page: Page) {
    return session(page, (s) => s.gameState.round() - 1)
}

function undo(page: Page) {
    return table(page).locator('.header').getByRole('button', { name: 'Undo', exact: true })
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

// One Decision taken with the panel's own buttons: Stock while it is open, the seat opening at
// the minimum and every other seat passing; otherwise Ranch with no ranch; otherwise Track with
// no railroad.
async function takeADecision(page: Page) {
    const open = await session(page, (s) =>
        s.decisions.filter((view) => view.available).map((view) => view.decision)
    )
    if (open.includes(Decision.Stock)) {
        await press(page, button(page, /^Stock, \d of 3$/))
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
    } else if (open.includes(Decision.Ranch)) {
        await press(page, button(page, /^Ranch, \d of 4$/))
        await press(page, button(page, 'Take no ranch'))
    } else {
        await press(page, button(page, /^Track, \d of 5$/))
        await press(page, button(page, 'Build nothing'))
    }
    await expect.poll(() => machineState(page)).toBe('ChoosingDecision')
}

test('plays the initial auctions, a Track Decision with an Undo, then Decisions through the first General Dividends', async ({
    page
}) => {
    test.setTimeout(180_000)
    await createGame(page)
    await expect(actionArea(page).getByTestId('band')).toContainText(/Initial auction/i)
    await playInitialAuctionsByHand(page)
    await expect(actionArea(page).getByTestId('band')).toHaveText('Pick an action')

    // A Track Decision: a build, taken back with Undo, built again, then End track.
    await press(page, button(page, 'Track, 0 of 5'))
    await press(page, button(page, /^MP/))
    const before = await trackCount(page)
    await press(page, await pickOnScreen(page))
    await expect.poll(() => trackCount(page)).toBe(before + 1)
    await press(page, undo(page))
    await expect.poll(() => trackCount(page)).toBe(before)
    await expect(actionArea(page).getByTestId('band')).toContainText(/3 builds left/i)
    await press(page, await pickOnScreen(page))
    await expect.poll(() => trackCount(page)).toBe(before + 1)
    await press(page, button(page, 'End track'))
    await expect.poll(() => machineState(page)).toBe('ChoosingDecision')

    // Decisions until two markers reach End and General Dividends are paid.
    for (let turn = 0; turn < 12 && (await roundsPaid(page)) === 0; turn++) {
        await takeADecision(page)
    }
    expect(await roundsPaid(page)).toBe(1)
    // The progress line: over the map's corner on a desktop, in the right pane on a phone.
    await expect(table(page)).toContainText(/Round 2 of 8/)
    await expectNoSidewaysScroll(page)

    // History holds round 1 with its General Dividends.
    await table(page).getByRole('tab', { name: 'History' }).click()
    const round = table(page).getByTestId('history').getByRole('region', { name: 'Round 1' })
    await expect(round.locator('li.event').first()).toHaveText(/^General Dividends: /)
    await expect(round).toContainText(/MP ×1 for \$\d+/)
    await expectNoRulesText(page)
})

// Holds the next save open until released, as a slow connection would: the harness's local store
// keeps that save's transaction busy, so the save does not land.
async function holdNextSave(page: Page) {
    await page.evaluate(() => {
        const put = IDBObjectStore.prototype.put
        let held = true
        window.addEventListener('release-save', () => (held = false), { once: true })
        const keepOpen = (store: IDBObjectStore) => {
            if (held) store.count().onsuccess = () => keepOpen(store)
        }
        IDBObjectStore.prototype.put = function (
            this: IDBObjectStore,
            ...args: Parameters<IDBObjectStore['put']>
        ) {
            IDBObjectStore.prototype.put = put
            const request = put.apply(this, args)
            keepOpen(this)
            return request
        }
    })
}

function releaseSave(page: Page) {
    return page.evaluate(() => window.dispatchEvent(new Event('release-save')))
}

// Every button the title draws in the action box and on the cards.
function ownControls(page: Page) {
    return table(page).locator('.action-area button, [data-railroad] button')
}

test('while a build’s save is in flight no pick, control or card can act, and all return once it lands', async ({
    page
}) => {
    test.setTimeout(90_000)
    await createGame(page)
    await playInitialAuctionsByHand(page)
    await press(page, button(page, 'Track, 0 of 5'))
    await press(page, button(page, /^MP/))
    const picks = map(page).locator('g.pick')
    await expect(picks.first()).toBeVisible()
    const before = await trackCount(page)

    await holdNextSave(page)
    await (await pickOnScreen(page)).click()
    await expect.poll(() => session(page, (s) => s.busy)).toBe(true)
    await expect(picks).toHaveCount(0)
    const controls = await ownControls(page).all()
    expect(controls.length).toBeGreaterThan(0)
    for (const control of controls) await expect(control).toBeDisabled()
    // Nothing is staged, so Undo waits on the save as well.
    await expect(undo(page)).toBeDisabled()
    expect(await session(page, (s) => s.canAct)).toBe(false)

    await releaseSave(page)
    await settle(page)
    await expect.poll(() => trackCount(page)).toBe(before + 1)
    await expect(picks.first()).toBeVisible()
    await expect(button(page, 'End track')).toBeEnabled()
    await expect(undo(page)).toBeEnabled()
})

test('while a Decision’s save is in flight every Decision and choice is disabled', async ({
    page
}) => {
    test.setTimeout(90_000)
    await createGame(page)
    await playInitialAuctionsByHand(page)
    await press(page, button(page, 'Ranch, 0 of 4'))
    await holdNextSave(page)
    await button(page, 'Take no ranch').click()
    await expect.poll(() => session(page, (s) => s.busy)).toBe(true)
    const controls = await ownControls(page).all()
    expect(controls.length).toBeGreaterThan(0)
    for (const control of controls) await expect(control).toBeDisabled()
    await releaseSave(page)
    await settle(page)
    await expect(actionArea(page).getByTestId('band')).toHaveText('Pick an action')
    await expect(button(page, 'Ranch, 1 of 4')).toBeEnabled()
})
