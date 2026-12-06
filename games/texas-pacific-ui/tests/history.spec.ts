import { expect, test, type Page } from '@playwright/test'
import { ActionType, Decision } from '@tabletop/texas-pacific'
import {
    actionArea,
    button,
    createGame,
    expectNoRulesText,
    expectReadable,
    failOnPageErrors,
    header,
    playInitialAuctionsByHand,
    press,
    session,
    settle,
    table
} from './table.js'
import {
    act,
    edited,
    finishedPosition,
    openPosition,
    openedPosition,
    type Position
} from './scenario.js'

failOnPageErrors()

function history(page: Page) {
    return table(page).getByTestId('history')
}

function round(page: Page, number: number) {
    return history(page).getByRole('region', { name: `Round ${number}` })
}

async function openHistory(page: Page) {
    await table(page).getByRole('tab', { name: 'History' }).click()
    await expect(history(page)).toBeVisible()
}

// General Dividends `count` times: each time the turn player takes the Ranch Decision with no
// ranch while Stock's marker is in End, its marker joining it.
function roundsPlayed(count: number): Position {
    let position = openedPosition()
    for (let paid = 0; paid < count; paid++) {
        position = edited(position, (state) => {
            state.decisions[Decision.Stock] = 3
            state.decisions[Decision.Ranch] = 3
        })
        position = act(position, { type: ActionType.ChooseRanch })
    }
    return position
}

test.describe('the History tab', () => {
    test('lists round 1: each initial auction’s result and each turn, in short lines, no bid or pass', async ({
        page
    }) => {
        await createGame(page)
        await playInitialAuctionsByHand(page)
        await press(page, button(page, 'Ranch, 0 of 4'))
        await press(page, button(page, 'Take no ranch'))
        await openHistory(page)
        const first = round(page, 1)
        await expect(first.getByRole('button', { name: 'Round 1' })).toHaveAttribute(
            'aria-expanded',
            'true'
        )
        const lines = first.getByRole('listitem')
        await expect(lines).toHaveCount(5)
        for (const [index, railroad] of ['GHH', 'KATY', 'MP', 'SP'].entries()) {
            await expect(lines.nth(index)).toHaveText(
                new RegExp(`^\\w+ won ${railroad} for \\$\\d+ · initial auction$`)
            )
        }
        await expect(lines.nth(4)).toHaveText(/^\w+: Ranch · none taken$/)
        await expect(history(page)).not.toContainText(/ bid \$| passed/)
        await expectReadable(history(page))
        await expectNoRulesText(page)
    })

    test('ends a round with its General Dividends, set apart, and the last with the game over line', async ({
        page
    }) => {
        await openPosition(page, finishedPosition({ dana: 92, rhys: 53, ann: 55, tovah: 68 }))
        await openHistory(page)
        const number = await session(page, (s) => s.gameState.round() - 1)
        const last = round(page, number)
        const events = last.locator('li.event')
        await expect(events.nth(0)).toHaveText(/^General Dividends: (\w+ \+\$\d+(, )?)+$/)
        await expect(events.nth(1)).toHaveText(
            /^A share: GHH \$\d+ · KATY \$\d+ · MP \$\d+ · SP \$\d+$/
        )
        await expect(last.locator('li').last()).toHaveText(
            `Game over after round ${number}: Dana wins`
        )
        await expect(last.locator('li.end')).toHaveCSS('font-weight', '700')
        await expectReadable(history(page))
    })

    test('opens the latest two rounds; an older one shows its General Dividends until pressed open', async ({
        page
    }) => {
        await openPosition(page, roundsPlayed(3))
        await openHistory(page)
        await expect(history(page).getByRole('region')).toHaveCount(3)
        await expect(history(page).getByRole('region').first()).toHaveAccessibleName('Round 3')
        const oldest = round(page, 1)
        const head = oldest.getByRole('button', { name: 'Round 1' })
        await expect(head).toHaveAttribute('aria-expanded', 'false')
        await expect(oldest.getByRole('listitem')).toHaveCount(0)
        await expect(oldest.locator('.closed')).toHaveText(/^General Dividends: /)
        await expect(round(page, 2).getByRole('button')).toHaveAttribute('aria-expanded', 'true')
        await expectReadable(history(page))
        await head.click()
        await expect(head).toHaveAttribute('aria-expanded', 'true')
        await expect(oldest.getByRole('listitem').first()).toHaveText(/initial auction$/)
        await head.click()
        await expect(oldest.getByRole('listitem')).toHaveCount(0)
    })
})

test('the history view names the step behind the state on screen', async ({ page }) => {
    await createGame(page)
    await playInitialAuctionsByHand(page)
    await table(page).getByRole('button', { name: 'step backwards' }).first().click()
    await settle(page)
    await expect(header(page)).toHaveText(/History/i)
    await expect(actionArea(page).getByTestId('history-step')).toHaveText(
        /^\w+ (bid \$\d+ for|passed on) SP$/
    )
    await expectNoRulesText(page)
})
