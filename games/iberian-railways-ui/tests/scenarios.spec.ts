import { expect, test } from '@playwright/test'
import { actionArea, failOnPageErrors, map, openScenario, session, table } from './table.js'

failOnPageErrors()

test.skip(({ isMobile }) => isMobile, 'desktop only')

// Each scenario as the harness lists it, and the band its position shows.
const SCENARIOS: [string, RegExp][] = [
    ['First turn', /Choose an action/],
    ['Start chosen', /^Start/],
    ['Expand under way', /^Expand/],
    ['Shared city', /Choose an action/],
    ['Pay off', /Pay off a loan\?/],
    ['Purchase', /^Purchase/],
    ['Merge', /^Merge/],
    ['Insolvent', /Choose an action/],
    ['Removal', /Choose an action/],
    ['Last cube', /Choose an action/],
    ['Game end', /wins|share the win/],
    ['Game end five seats removal', /wins|share the win/]
]

// Words that would give a rule or explain a figure, in any text or accessible name.
const RULE_WORDS =
    /rules|how to|÷|per loan|per cube|surcharge|interest table|second player|merge bonus/i

for (const [name, band] of SCENARIOS) {
    test(`opens the “${name}” scenario in the harness`, async ({ page }) => {
        await openScenario(page, name)
        await expect(map(page)).toBeVisible()
        await expect(actionArea(page).locator('.band .prompt')).toHaveText(band)
        const actions = await session(page, (current) => current.actions.length)
        expect(actions).toBeGreaterThanOrEqual(name === 'First turn' ? 0 : 1)
        // At rest nothing moves: no running animation or transition anywhere on the table.
        expect(
            await table(page).evaluate((root) => root.getAnimations({ subtree: true }).length)
        ).toBe(0)
        // No rule, reference or figure's reason in the words or the accessible names.
        const words = await table(page).evaluate((root) =>
            [
                root.textContent ?? '',
                ...[...root.querySelectorAll('[aria-label], [title]')].map(
                    (element) =>
                        `${element.getAttribute('aria-label') ?? ''} ${element.getAttribute('title') ?? ''}`
                )
            ].join(' ')
        )
        expect(words).not.toMatch(RULE_WORDS)
    })
}
