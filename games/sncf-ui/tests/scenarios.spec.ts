import { expect, test } from '@playwright/test'
import {
    expectNoRulesText,
    expectNoSidewaysScroll,
    failOnPageErrors,
    openScenario,
    session,
    table
} from './table.js'

failOnPageErrors()

// The harness's Scenarios menu, as it names each file in src/scenarios, with the step it opens at.
const SCENARIOS = [
    ['Opening turn', 'ChoosingAction'],
    ['Shared hex build', 'Building'],
    ['Sale and purchase', 'Buying'],
    ['Empty box', 'ChoosingAction'],
    ['Sealed suburb', 'Building'],
    ['Last turn', 'ChoosingAction'],
    ['End with a penalty', 'EndOfGame'],
    ['Germany opening turn', 'ChoosingAction'],
    ['Germany start or build', 'ChoosingAction'],
    ['Germany end', 'EndOfGame']
] as const

test.describe('the harness scenarios', () => {
    for (const [name, step] of SCENARIOS) {
        test(`${name} opens on its table`, async ({ page }) => {
            await openScenario(page, name)
            expect(await session(page, (s) => s.gameState.machineState)).toBe(step)
            await expect(table(page).getByRole('group', { name: 'Map', exact: true })).toBeVisible()
            await expectNoSidewaysScroll(page)
            await expectNoRulesText(page)
        })
    }
})
