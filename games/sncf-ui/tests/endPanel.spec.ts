import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    expectNoRulesText,
    expectNoSidewaysScroll,
    failOnPageErrors,
    openScenario,
    table,
    tokenColour
} from './table.js'

failOnPageErrors()

function ranks(page: Page) {
    return actionArea(page).getByRole('list', { name: 'Final scores' }).locator(':scope > li')
}

test.describe('the end panel', () => {
    test('names the winner and the seat they tied with, then ranks every seat with what the limit cost it', async ({
        page
    }) => {
        await openScenario(page, 'End with a penalty')
        const band = actionArea(page).locator('.band')
        await expect(band).toContainText('Rhys wins')
        await expect(band).toContainText('Tied with Dana at 22')
        await expect(ranks(page)).toHaveCount(4)
        const expected = [
            ['1', 'Rhys', '22'],
            ['2', 'Dana', '22'],
            ['3', 'Ann', '21'],
            ['4', 'Tovah', '7']
        ] as const
        for (const [index, [place, name, score]] of expected.entries()) {
            const row = ranks(page).nth(index)
            await expect(row.locator('.place')).toHaveText(place)
            await expect(row.locator('.name')).toHaveText(name)
            await expect(row.locator('.score')).toHaveText(score)
        }
        await expect(ranks(page).nth(3).locator('.penalty')).toHaveText('−40')
        await expect(ranks(page).locator('.penalty')).toHaveCount(1)
        // The winner is outlined in ink.
        const ink = await tokenColour(page, '--sn-ink')
        await expect(ranks(page).nth(0)).toHaveCSS('border-top-color', ink)
        await expect(ranks(page).nth(0)).toHaveCSS('border-top-width', '2px')
        await expect(ranks(page).nth(1)).toHaveCSS('border-top-width', '1px')
        // Nothing says which end condition fired.
        await expect(actionArea(page)).not.toContainText(/Marseille|box|ended|condition/i)
        await expect(table(page).getByRole('region', { name: 'Status' })).toContainText('final')
        await expectNoRulesText(page)
        await expectNoSidewaysScroll(page)
    })

    test('shows the revealed holdings in each row on a phone, and in the player cards wider', async ({
        page,
        isMobile
    }) => {
        await openScenario(page, 'End with a penalty')
        const held = ranks(page).nth(3).getByRole('list', { name: 'Holdings' })
        if (isMobile) {
            await expect(held).toBeVisible()
            // Only the colours held: Tovah holds Red and Blue.
            await expect(held.getByRole('listitem')).toHaveCount(2)
            await expect(held).toContainText('13')
        } else {
            await expect(held).toHaveCount(0)
            await expect(
                table(page).getByRole('region', { name: 'Tovah', exact: true }).getByRole('list')
            ).toBeVisible()
        }
    })
})
