import { expect, test } from '@playwright/test'
import {
    actionArea,
    expectNoRulesText,
    expectNoSidewaysScroll,
    failOnPageErrors,
    map,
    openScenario
} from './table.js'

failOnPageErrors()

// Every harness scenario (src/scenarios), by the name the harness lists it under, and the band it
// opens on.
const SCENARIOS: [string, RegExp][] = [
    ['First action', /^\s*Choose an action\s*Charter Line A\s*$/],
    ['Action choice', /^\s*Choose an action\s*$/],
    ['Charter auction', /^\s*Charter auction · Line A\s*$/],
    ['Common auction', /^\s*Common share auction · Line [A-T]\s*$/],
    ['Colour choice', /^\s*Line [A-T] · Choose a colour\s*$/],
    ['Home choice', /^\s*Line [A-T] · Choose a home city\s*$/],
    ['Charter build', /^\s*Line [A-T] · Build: \$\d+ left/],
    ['Build finish', /^\s*Line [A-T] · Build: \$\d+ left/],
    ['Game over', /(wins|share the win)\s*Game over after turn \d+\s*$/]
]

for (const [scenario, band] of SCENARIOS) {
    test(`${scenario} opens in the harness on its band, with no rules text and no sideways scroll`, async ({
        page
    }) => {
        await openScenario(page, scenario)
        await expect(map(page)).toHaveCount(1)
        await expect(actionArea(page).locator('.band').first()).toHaveText(band)
        await expectNoRulesText(page)
        await expectNoSidewaysScroll(page)
    })
}
