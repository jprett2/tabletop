import { expect, test } from '@playwright/test'
import { actionArea, boardFrame, createGame, failOnPageErrors, header, table } from './table.js'

failOnPageErrors()

test('a new game opens the table: the turn header, the action box and the map frame', async ({
    page
}) => {
    await createGame(page)
    await expect(table(page)).toBeVisible()
    await expect(header(page)).toHaveText(/Your turn/i)
    await expect(actionArea(page)).toBeVisible()
    await expect(boardFrame(page)).toBeVisible()
})
