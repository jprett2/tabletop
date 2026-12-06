import { expect, test } from '@playwright/test'
import { createGame, expectReadable, failOnPageErrors, table } from './table.js'

failOnPageErrors()

// Runs at 1280 on a desktop and at 390 on a phone.
test('in the Chat tab a message, its time and the composer read at AA on the panel and its hover tint', async ({
    page
}) => {
    await createGame(page)
    await table(page).getByRole('tab', { name: 'Chat' }).click()
    const composer = table(page).locator('textarea[name="message"]')
    await expect(composer).toBeEnabled()
    await composer.fill('All aboard at Fort Worth')
    await composer.press('Enter')
    // The message's own block: the desktop's chat line, or a phone's message row (the innermost
    // block holding the text and its time).
    const panel = table(page).getByRole('tabpanel', { name: 'Chat' })
    const message = panel
        .locator('.chat-line, div.group')
        .filter({ hasText: 'All aboard at Fort Worth' })
        .last()
    await expect(message).toBeVisible()
    await expect(message.locator('time, p.text-xs').first()).toBeVisible()
    await expectReadable(message)
    await message.hover()
    await expectReadable(message)
    await composer.fill('Next stop El Paso')
    await expectReadable(composer)
})
