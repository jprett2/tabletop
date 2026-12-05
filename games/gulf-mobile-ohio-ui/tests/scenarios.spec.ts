import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    expectNoRulesText,
    expectNoSidewaysScroll,
    failOnPageErrors,
    map,
    openScenario,
    session,
    table
} from './table.js'

failOnPageErrors()

const ACTION_CHOICE = /^\s*Choose an action\s*$/
const BUILD = /^\s*Line [A-T] · Build: \$\d+ left/
const END = /(wins|share the win)\s*Game over after turn \d+\s*$/

// The seat chips the status shows: the block beside the map, or a phone's status line.
function statusChips(page: Page) {
    return table(page).locator('.column .side .status .chip, .column .status-line .chip')
}

// Every harness scenario (src/scenarios), by the name the harness lists it under, the band it
// opens on, and what else it must show.
const SCENARIOS: [string, RegExp, ((page: Page) => Promise<void>)?][] = [
    ['First action', /^\s*Choose an action\s*Charter Line A\s*$/],
    ['Action choice', ACTION_CHOICE],
    ['Charter auction', /^\s*Charter auction · Line A\s*$/],
    ['Common auction', /^\s*Common share auction · Line [A-T]\s*$/],
    ['Colour choice', /^\s*Line [A-T] · Choose a colour\s*$/],
    ['Home choice', /^\s*Line [A-T] · Choose a home city\s*$/],
    ['Charter build', BUILD],
    [
        'Common build finish',
        BUILD,
        async (page) => {
            await expect(actionArea(page).locator('.row .gmo-btn')).toHaveText(['Finish build'])
        }
    ],
    [
        'Presidential build',
        BUILD,
        async (page) => {
            expect(await session(page, (shown) => shown.gameState.building?.kind)).toBe(
                'presidential'
            )
            expect(await map(page).locator('[data-pick]').count()).toBeGreaterThan(0)
        }
    ],
    [
        'Dividends paid',
        ACTION_CHOICE,
        async (page) => {
            expect(await session(page, (shown) => shown.gameState.saleMarker)).toBe(0)
            expect(
                await session(page, (shown) =>
                    shown.historyTurns.flatMap((turn) => turn.lines).some((line) => line.result)
                )
            ).toBe(true)
        }
    ],
    ['Waiting view', ACTION_CHOICE],
    ['Cancelled charter', ACTION_CHOICE],
    [
        'Six colours end',
        END,
        async (page) => {
            await expect(
                table(page)
                    .getByText(/^Turn \d+ · final$/)
                    .first()
            ).toBeVisible()
        }
    ],
    ['All passed end', END],
    [
        'Five seats',
        ACTION_CHOICE,
        async (page) => {
            await expect(statusChips(page)).toHaveCount(5)
        }
    ],
    [
        'Three seats',
        ACTION_CHOICE,
        async (page) => {
            await expect(statusChips(page)).toHaveCount(3)
        }
    ]
]

for (const [scenario, band, shows] of SCENARIOS) {
    test(`${scenario} opens in the harness on its band, with no rules text and no sideways scroll`, async ({
        page
    }) => {
        await openScenario(page, scenario)
        await expect(map(page)).toHaveCount(1)
        await expect(actionArea(page).locator('.band').first()).toHaveText(band)
        await shows?.(page)
        await expectNoRulesText(page)
        await expectNoSidewaysScroll(page)
    })
}

// The waiting view: the harness's Non-active view shows the table to a seat not on the clock.
test('shows the waiting view to a seat not on the clock', async ({ page }) => {
    await openScenario(page, 'Waiting view')
    const acting = await session(page, (shown) =>
        shown.actingPlayerId ? shown.getPlayerName(shown.actingPlayerId) : ''
    )
    await page.getByRole('button', { name: 'Options' }).click()
    await page.getByText('Non-active view').first().click()
    await page.keyboard.press('Escape')
    await expect(actionArea(page).locator('.band').first()).toHaveText(`${acting} to act`)
    await expect(actionArea(page).getByText('Waiting', { exact: true })).toBeVisible()
    await expect(actionArea(page).getByRole('button')).toHaveCount(0)
    await expectNoRulesText(page)
    await expectNoSidewaysScroll(page)
})
