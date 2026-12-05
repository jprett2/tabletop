import { expect, test } from '@playwright/test'
import {
    actionArea,
    expectNoAnimation,
    expectNoRulesText,
    expectNoSidewaysScroll,
    failOnPageErrors,
    map,
    openScenario,
    session,
    table
} from './table.js'

failOnPageErrors()

// Every harness scenario (src/scenarios), by the name the harness lists it under.
const SCENARIOS = [
    'First build',
    'Pass entry',
    'Full city',
    'Takeover',
    'Shut down',
    'Refill',
    'Game end sixty vp',
    'Game end empty holdings',
    'Game end could not spend',
    'Game end every district reached'
]

const ENDS = SCENARIOS.filter((name) => name.startsWith('Game end'))

for (const scenario of SCENARIOS) {
    test(`${scenario} loads in the harness at rest, with no rules text and no sideways scroll`, async ({
        page
    }) => {
        await openScenario(page, scenario)
        await expect(map(page)).toHaveCount(1)
        await expectNoRulesText(page)
        // Opening a game plays no change: nothing travels and no CSS animation runs.
        await expectNoAnimation(page)
        await expect(table(page).locator('.motion-layer .flyer')).toHaveCount(0)
        await expectNoSidewaysScroll(page)
    })
}

for (const scenario of ENDS) {
    test(`${scenario} shows the end panel: the winner line, the last round and every seat’s final VP`, async ({
        page
    }) => {
        await openScenario(page, scenario)
        const area = actionArea(page)
        const winners = await session(page, (s) => s.winnerLine)
        await expect(area.locator('.band')).toContainText(winners)
        const round = await session(page, (s) => s.gameEnd?.round)
        await expect(area.locator('.band')).toContainText(`Game over after round ${round}`)
        const ranking = await session(page, (s) => s.gameEnd?.ranking ?? [])
        const tiles = area.getByRole('list', { name: 'Final VP' }).getByRole('listitem')
        await expect(tiles).toHaveCount(ranking.length)
        for (const [index, row] of ranking.entries()) {
            await expect(tiles.nth(index)).toContainText(`${row.vp}`)
        }
    })
}

test('the takeover offers the unused groups as gold-edged cards and in the action row', async ({
    page
}) => {
    await openScenario(page, 'Takeover')
    const groups = await session(page, (s) => s.takeover?.groupIds.length ?? 0)
    expect(groups).toBeGreaterThan(0)
    await expect(actionArea(page).getByRole('button', { name: /^Take over / })).toHaveCount(groups)
    await expect(
        table(page).getByRole('region', { name: 'Railroads' }).locator('button.card')
    ).toHaveCount(groups)
})

test('the refill offers the refilling seat’s districts and shows the Replacement Order', async ({
    page
}) => {
    await openScenario(page, 'Refill')
    const choices = await session(page, (s) => s.claimChoices.length)
    expect(choices).toBeGreaterThan(1)
    await expect(actionArea(page).locator('.band')).toContainText('Place a claim · position')
    await expect(table(page).getByLabel('Replacement order')).toBeVisible()
})
