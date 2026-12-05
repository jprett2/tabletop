import { expect, test } from '@playwright/test'
import { actionArea, failOnPageErrors, map, openScenario, session } from './table.js'

failOnPageErrors()

test.skip(({ isMobile }) => isMobile, 'desktop only')

// Each scenario as the harness lists it, and the band its position shows.
const SCENARIOS: [string, RegExp][] = [
    ['First turn', /Choose an action/],
    ['Start under way', /^Start/],
    ['Shared city', /Choose an action/],
    ['Merge', /^Merge/],
    ['Lone approach start', /Pay off a loan\?/],
    ['Orient express pick', /Pick the Orient Express route/],
    ['Orient express claimed', /Choose an action/],
    ['Insolvent', /Choose an action/],
    ['Removal', /Choose an action/],
    ['Last cube', /Choose an action/],
    ['Game end', /wins|share the win/],
    ['Game end five seats removal', /wins|share the win/]
]

for (const [name, band] of SCENARIOS) {
    test(`opens the “${name}” scenario in the harness`, async ({ page }) => {
        await openScenario(page, name)
        await expect(map(page)).toBeVisible()
        await expect(actionArea(page).locator('.band .prompt')).toHaveText(band)
        const actions = await session(page, (current) => current.actions.length)
        expect(actions).toBeGreaterThanOrEqual(name === 'First turn' ? 0 : 1)
    })
}
