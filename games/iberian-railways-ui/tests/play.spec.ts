import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    createGame,
    failOnPageErrors,
    map,
    openScenario,
    press,
    session,
    table
} from './table.js'

failOnPageErrors()

function button(page: Page, name: string) {
    return actionArea(page).getByRole('button', { name, exact: true })
}

function ring(page: Page, hexId: string) {
    return map(page).locator(`polygon.target[data-pick="${hexId}"]`)
}

function band(page: Page) {
    return actionArea(page).locator('.band .prompt')
}

async function answerPayOff(page: Page) {
    if ((await band(page).textContent()) === 'Pay off a loan?') {
        await press(page, button(page, 'Keep loans'))
    }
}

// The seat on the clock's name, from the session.
function acting(page: Page) {
    return session(page, (current) =>
        current.actingPlayerId ? current.getPlayerName(current.actingPlayerId) : ''
    )
}

test('plays a first turn through the table: choose, stage, build, the pay-off step, purchase and merge', async ({
    page,
    isMobile
}) => {
    await createGame(page)
    const first = await acting(page)
    await press(page, button(page, 'Start'))
    await press(page, ring(page, 'hex.9-17'))
    await press(page, ring(page, 'hex.10-16'))
    await press(page, button(page, 'Build'))
    await answerPayOff(page)

    const second = await acting(page)
    expect(second).not.toBe(first)
    await press(page, button(page, 'Start'))
    await press(page, ring(page, 'hex.7-5'))
    await press(page, ring(page, 'hex.8-4'))
    await press(page, button(page, 'Build'))
    await answerPayOff(page)

    await press(page, button(page, 'Purchase'))
    if (isMobile) {
        await press(page, actionArea(page).getByRole('button', { name: '$5 Lisbon' }))
    } else {
        await press(page, table(page).locator('[data-cards] button[data-card="card.lisbon"]'))
    }
    await press(page, button(page, 'Buy'))

    await press(page, button(page, 'Merge'))
    await press(page, button(page, 'Build nothing'))

    await expect(band(page)).toHaveText('Choose an action')
    expect(await acting(page)).toBe(first)
    const state = await session(page, (current) => ({
        cubes: current.gameState.track.map((cube) => cube.hexId),
        lisbon: current.gameState.cards['card.lisbon']?.playerId,
        turn: current.turnNumber
    }))
    expect(state.cubes).toEqual(['hex.9-17', 'hex.10-16', 'hex.7-5', 'hex.8-4'])
    expect(state.lisbon).toBeDefined()
    expect(state.turn).toBe(2)
    await expect(map(page).locator('rect.cube')).toHaveCount(4)

    if (!isMobile) {
        await press(page, table(page).getByRole('tab', { name: 'History' }))
        const history = table(page).locator('[data-history]')
        await expect(history.locator('section').first()).toHaveAccessibleName(/^Turn 1 · /)
        // The first turn is the fourth newest, folded to its main line until its heading opens it.
        await expect(history).toContainText(`${first} built 2 · $7 · 2 loans · reached Toledo`)
        await expect(history).not.toContainText(`${first} chose Start`)
        await press(page, history.getByRole('button', { name: new RegExp(`· ${first}$`) }))
        await expect(history).toContainText(`${first} chose Start`)
    }
})

test('reads the end panel of a finished game: the winner line, the turn, the ranking and the awards', async ({
    page
}) => {
    await openScenario(page, 'Game end')
    const end = await session(page, (current) => ({
        winners: current.endPlaces
            .filter((place) => place.winner)
            .map((place) => current.getPlayerName(place.playerId)),
        places: current.endPlaces.length,
        turn: current.endTurn
    }))
    const line = end.winners.length === 1 ? `${end.winners[0]} wins` : /share the win$/
    await expect(band(page)).toHaveText(line)
    await expect(actionArea(page).locator('.band .figures')).toHaveText(`After turn ${end.turn}`)
    await expect(actionArea(page).locator('[data-ranking] li')).toHaveCount(end.places)
    await expect(actionArea(page).locator('[data-ranking] li.winner')).toHaveCount(
        end.winners.length
    )
    await expect(actionArea(page).locator('[data-awards] [data-award]')).toHaveCount(7)
    await expect(table(page).getByRole('button', { name: 'Undo' })).toHaveCount(0)
    await expect(table(page).locator('[data-turn-order]').first()).toContainText('Final')
})

test('on a phone the end panel lists each award on one line, its label at the left and its figures at the right', async ({
    page,
    isMobile
}) => {
    test.skip(!isMobile, 'phone only')
    await openScenario(page, 'Game end')
    const rows = await actionArea(page)
        .locator('[data-awards] [data-award]')
        .evaluateAll((all) =>
            all.map((award) => {
                const box = award.getBoundingClientRect()
                const label = award.querySelector('.label')?.getBoundingClientRect()
                const points = award.querySelector('.vp')?.getBoundingClientRect()
                return {
                    left: Math.round(box.left),
                    height: box.height,
                    labelAtLeft: label ? label.left - box.left < 12 : false,
                    pointsAtRight: points ? box.right - points.right < 12 : false
                }
            })
        )
    expect(rows).toHaveLength(7)
    expect(new Set(rows.map((row) => row.left)).size).toBe(1)
    expect(rows.every((row) => row.height < 32 && row.labelAtLeft && row.pointsAtRight)).toBe(true)
    // The ranking takes two places to a row.
    const places = await actionArea(page)
        .locator('[data-ranking] li')
        .evaluateAll((all) => all.map((place) => Math.round(place.getBoundingClientRect().left)))
    expect(new Set(places).size).toBe(2)
})

test('ranks a removed player last, reading "Out", in a five-seat end', async ({ page }) => {
    await openScenario(page, 'Game end five seats removal')
    const out = await session(page, (current) => current.gameState.out.length)
    expect(out).toBeGreaterThan(0)
    const places = actionArea(page).locator('[data-ranking] li .points')
    await expect(places).toHaveCount(5)
    const marks = await places.allTextContents()
    expect(marks.slice(5 - out)).toEqual(Array(out).fill('Out'))
    expect(marks.slice(0, 5 - out).every((mark) => /^\d+ VP$/.test(mark))).toBe(true)
})

test('shows an insolvent seat its aside and a removed player’s card faded, marked out', async ({
    page
}) => {
    await openScenario(page, 'Removal')
    await expect(table(page).locator('[data-players-panel] [data-out]')).toHaveCount(1)
    await expect(table(page).locator('[data-turn-order] .seat.out').first()).toBeAttached()
})
