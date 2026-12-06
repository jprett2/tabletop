import { expect, test, type Locator, type Page } from '@playwright/test'
import {
    actionArea,
    boardFrame,
    createGame,
    failOnPageErrors,
    map,
    openScenario,
    press,
    session,
    table
} from './table.js'

failOnPageErrors()

function button(page: Page, name: string | RegExp) {
    return actionArea(page).getByRole('button', { name, exact: typeof name === 'string' })
}

// The targets in view, nearest the frame's centre first, named cities first when asked.
async function targetsInView(page: Page, selector: string, cityFirst: boolean): Promise<number[]> {
    await boardFrame(page).scrollIntoViewIfNeeded()
    return map(page).evaluate(
        (svg, { selector, cityFirst }) => {
            const frame = svg.closest('.board-frame')?.getBoundingClientRect()
            if (!frame) return []
            const view = {
                left: Math.max(frame.left, 0),
                top: Math.max(frame.top, 0),
                right: Math.min(frame.right, window.innerWidth),
                bottom: Math.min(frame.bottom, window.innerHeight)
            }
            const centre = { x: (view.left + view.right) / 2, y: (view.top + view.bottom) / 2 }
            return [...svg.querySelectorAll(selector)]
                .map((target, at) => {
                    const box = target.getBoundingClientRect()
                    const inside =
                        box.left >= view.left &&
                        box.right <= view.right &&
                        box.top >= view.top &&
                        box.bottom <= view.bottom
                    const city = !!target.closest('g')?.querySelector('text.name')
                    const away =
                        Math.hypot(
                            box.x + box.width / 2 - centre.x,
                            box.y + box.height / 2 - centre.y
                        ) + (cityFirst && !city ? 10_000 : 0)
                    return { at, inside, city, away }
                })
                .filter((target) => target.inside && (!cityFirst || target.city))
                .toSorted((a, b) => a.away - b.away)
                .map((target) => target.at)
        },
        { selector, cityFirst }
    )
}

async function nearestTarget(page: Page, selector: string): Promise<Locator> {
    const [index] = await targetsInView(page, selector, false)
    expect(index).toBeDefined()
    return map(page)
        .locator(selector)
        .nth(index ?? -1)
}

const RING = 'g.pick[data-pick] polygon.hit'

async function tap(page: Page, target: Locator) {
    await expect(target).toBeInViewport({ ratio: 1 })
    expect((await target.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(37)
    await press(page, target)
}

// Stages a Start in two neighbouring cities as a player would, ring by ring, taking back the first
// city with Undo while it has no city ringed beside it in view, then builds it.
async function startInTwoCities(page: Page) {
    const build = button(page, /^Build 2/)
    const undo = table(page).getByRole('button', { name: 'Undo' })
    for (const first of (await targetsInView(page, RING, true)).slice(0, 12)) {
        await tap(page, map(page).locator(RING).nth(first))
        const [second] = await targetsInView(page, RING, true)
        if (second !== undefined) {
            await tap(page, map(page).locator(RING).nth(second))
            if (await build.isEnabled()) {
                await press(page, build)
                return
            }
            await press(page, undo.first())
        }
        await press(page, undo.first())
    }
    throw new Error('No two neighbouring cities in view')
}

// Answers the pay-off step when the turn's money offers it; says whether it did.
async function answerPayOff(page: Page, payOff: boolean): Promise<boolean> {
    if (!(await button(page, 'Not now').isVisible())) {
        return false
    }
    await expect(actionArea(page).getByText('Pay off a loan?')).toBeVisible()
    await press(page, button(page, payOff ? /^Pay off a loan: / : 'Not now'))
    return true
}

test('plays a first round through the table: choose, stage, build, the pay-off step, purchase and merge', async ({
    page,
    isMobile
}) => {
    await createGame(page)
    const round = () =>
        session(page, (current) => current.gameState.roundManager.currentRound?.number)
    expect(await round()).toBe(1)

    // The first two seats start railways; the money a build leaves offers the pay-off step, where
    // the first to reach it pays off a loan.
    const payOffs: boolean[] = []
    for (let seat = 0; seat < 2; seat++) {
        await press(page, button(page, 'Start'))
        await startInTwoCities(page)
        payOffs.push(await answerPayOff(page, !payOffs.includes(true)))
    }
    expect(payOffs).toContain(true)

    // The third buys a card: a gold card under the map, or a card button on a phone.
    await press(page, button(page, 'Purchase'))
    const card = isMobile
        ? actionArea(page).locator('button.choice.card').first()
        : table(page).locator('[data-cards-panel] [data-buyable="true"]').first()
    await press(page, card)
    await answerPayOff(page, false)

    // The fourth chooses Merge with no railway and builds nothing.
    await press(page, button(page, 'Merge'))
    await expect(actionArea(page).getByText('Merge · Needs two railways')).toBeVisible()
    await press(page, button(page, 'Build nothing'))
    await answerPayOff(page, false)

    expect(await round()).toBe(2)
    await expect(actionArea(page).getByText('Choose an action')).toBeVisible()
    const firstRound = await session(page, (current) =>
        current.historyRounds
            .find((each) => each.round === 1)
            ?.turns.map((turn) => turn.lines[0]?.parts.join(' · '))
    )
    expect(firstRound).toHaveLength(4)
    expect(firstRound?.[0]).toMatch(/ · Merge · nothing$/)
    expect(firstRound?.[3]).toMatch(/ · Start · \d cubes \$\d+ · /)
})

test('picks the Orient Express route railway by railway from the map and confirms it', async ({
    page
}) => {
    await openScenario(page, 'Orient express pick')
    await expect(actionArea(page).getByText('Pick the Orient Express route')).toBeVisible()
    const confirm = button(page, 'Confirm route')
    for (let pick = 0; pick < 20 && (await confirm.count()) === 0; pick++) {
        await tap(page, await nearestTarget(page, '[data-route-hex]'))
        const chooser = page.locator('[data-route-chooser]')
        if (await chooser.isVisible()) {
            await press(page, chooser.getByRole('button').first())
        }
    }
    await expect(actionArea(page).getByText(/^Orient Express route · \d+ railways$/)).toBeVisible()
    const picker = await session(page, (current) => current.actingPlayerId)
    await press(page, confirm)
    const claimer = await session(page, (current) => current.gameState.orientExpress?.playerId)
    expect(claimer).toBe(picker)
    await expect(
        table(page).locator(`[data-players-panel] [data-player="${claimer}"] .claim`)
    ).toHaveText('Orient Express')
})

test('the chooser where railways meet holds focus, closes on Escape or a tap elsewhere and hands focus on, to the ringless map once no hex is in reach', async ({
    page,
    isMobile
}) => {
    test.skip(isMobile, 'keyboard on a desktop')
    await openScenario(page, 'Orient express pick')
    const shared = map(page).locator('[data-route-hex][aria-label*=" or "]').first()
    await expect(shared).toBeAttached()
    await shared.focus()
    await page.keyboard.press('Enter')
    const chooser = page.locator('[data-route-chooser]')
    await expect(chooser).toBeVisible()
    const railways = chooser.getByRole('button')
    const count = await railways.count()
    expect(count).toBeGreaterThan(1)
    await expect(railways.first()).toBeFocused()
    for (let step = 1; step <= count; step++) {
        await page.keyboard.press('Tab')
        await expect(railways.nth(step % count)).toBeFocused()
    }
    await page.keyboard.press('Shift+Tab')
    await expect(railways.nth(count - 1)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(chooser).toHaveCount(0)
    await expect(shared).toBeFocused()
    const picked = await session(page, (current) => current.routePicked.length)
    expect(picked).toBe(0)

    // A tap anywhere else closes it too, picking nothing.
    await shared.focus()
    await page.keyboard.press('Enter')
    await expect(chooser).toBeVisible()
    await actionArea(page).locator('.band').click()
    await expect(chooser).toHaveCount(0)
    expect(await session(page, (current) => current.routePicked.length)).toBe(0)

    // A pick that takes the hex out of reach hands focus to the first hex still in reach.
    const hexId = await shared.getAttribute('data-route-hex')
    await shared.focus()
    await page.keyboard.press('Enter')
    await expect(chooser).toBeVisible()
    await expect(railways.first()).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Enter')
    await expect(chooser).toHaveCount(0)
    expect(await session(page, (current) => current.routePicked.length)).toBe(1)
    await expect(map(page).locator(`[data-route-hex="${hexId}"]`)).toHaveCount(0)
    await expect(map(page).locator('[data-route-hex]').first()).toBeFocused()
    expect(await map(page).evaluate((svg) => svg.contains(svg.ownerDocument.activeElement))).toBe(
        true
    )

    // Finishing the route by keyboard: every pick, through the chooser or on a hex with one
    // railway, hands focus to a hex still in reach; once none is left the map itself takes it,
    // with no focus ring round the board.
    const targets = map(page).locator('[data-route-hex]')
    for (let pick = 0; pick < 20 && (await targets.count()) > 0; pick++) {
        const focused = await page.evaluate(() => {
            const active = document.activeElement
            return active?.matches('[data-route-hex]') ? active.getAttribute('aria-label') : null
        })
        expect(focused).not.toBeNull()
        const before = await session(page, (current) => current.routePicked.length)
        await page.keyboard.press('Enter')
        if (focused?.includes(' or ')) {
            await expect(chooser).toBeVisible()
            await expect(railways.first()).toBeFocused()
            await page.keyboard.press('Enter')
            await expect(chooser).toHaveCount(0)
        }
        await expect
            .poll(() => session(page, (current) => current.routePicked.length))
            .toBe(before + 1)
    }
    await expect(targets).toHaveCount(0)
    await expect(button(page, 'Confirm route')).toBeVisible()
    await expect
        .poll(() => map(page).evaluate((svg) => svg === svg.ownerDocument.activeElement))
        .toBe(true)
    expect(await map(page).evaluate((svg) => getComputedStyle(svg).outlineStyle)).toBe('none')
})

test('reads the end panel of a finished game: the winner line, the ranking and the awards', async ({
    page,
    isMobile
}) => {
    await openScenario(page, 'Game end')
    const end = await session(page, (current) => ({
        winners: current.endPlaces
            .filter((place) => place.winner)
            .map((place) => current.getPlayerName(place.playerId)),
        places: current.endPlaces.length
    }))
    const line = end.winners.length === 1 ? `${end.winners[0]} wins` : /share the win$/
    await expect(actionArea(page).locator('.band .prompt')).toHaveText(line)
    await expect(actionArea(page).locator('.band .figures')).toHaveText('Game over')
    await expect(actionArea(page).locator('[data-ranking] li')).toHaveCount(end.places)
    await expect(actionArea(page).locator('[data-ranking] li.winner')).toHaveCount(
        end.winners.length
    )
    await expect(table(page).getByRole('button', { name: 'Undo' })).toHaveCount(0)
    if (isMobile) {
        await expect(actionArea(page).locator('[data-awards] [data-award]')).toHaveCount(7)
        await expect(map(page).locator('[data-awards-panel]')).toHaveCount(0)
    } else {
        await expect(map(page).locator('[data-awards-panel] [data-award]')).toHaveCount(7)
        await expect(actionArea(page).locator('[data-awards]')).toHaveCount(0)
    }
})

test('ranks a removed player below the others, marked out, in a five-seat end', async ({
    page
}) => {
    await openScenario(page, 'Game end five seats removal')
    const out = await session(page, (current) => current.gameState.out.length)
    expect(out).toBeGreaterThan(0)
    const places = actionArea(page).locator('[data-ranking] li')
    await expect(places).toHaveCount(5)
    const marked = await places.evaluateAll((all) =>
        all.map((place) => !!place.querySelector('.out'))
    )
    expect(marked).toEqual([...Array(5 - out).fill(false), ...Array(out).fill(true)])
})
