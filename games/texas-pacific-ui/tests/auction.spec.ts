import { expect, test, type Page } from '@playwright/test'
import { ALBUQUERQUE, ActionType, DALLAS, RailroadId } from '@tabletop/texas-pacific'
import { act, edited, openPosition, openedPosition } from './scenario.js'
import {
    actionArea,
    button,
    createGame,
    expectNoRulesText,
    expectReadable,
    failOnPageErrors,
    map,
    playInitialAuctionsByHand,
    press,
    session,
    table
} from './table.js'

failOnPageErrors()

function band(page: Page) {
    return actionArea(page).getByTestId('band')
}

function tokens(page: Page) {
    return actionArea(page).locator('.token')
}

test.describe('the initial auction', () => {
    test('shows the band, a token per seat in bidding order with the bidder ringed, and the stepper from the minimum', async ({
        page
    }) => {
        await createGame(page)
        await expect(band(page)).toContainText('GHH')
        await expect(band(page)).toContainText(/Initial auction · One share/i)
        await expect(band(page)).toContainText('minimum $3')
        await expect(tokens(page)).toHaveCount(4)
        const bidder = await session(page, (s) => s.auction?.currentBidderId)
        const ringed = actionArea(page).locator('.token.now')
        await expect(ringed).toHaveCount(1)
        await expect(ringed).toHaveAttribute('data-seat', bidder ?? '')
        await expect(ringed.locator('b')).toHaveText('?')
        await expect(ringed).toHaveAccessibleName(/, to bid$/)
        await expect(actionArea(page).locator('.certificate svg')).toHaveCount(1)
        await expect(button(page, 'Bid $3')).toBeVisible()
        await press(page, button(page, 'Raise bid'))
        await press(page, button(page, 'Bid $4'))
        await expect(band(page)).toContainText(/high \$4 /)
        await expect(actionArea(page).locator(`.token[data-seat="${bidder}"] b`)).toHaveText('$4')
        await press(page, button(page, 'Pass'))
        await expect(actionArea(page).locator('.token.passed')).toHaveCount(1)
        await expectReadable(actionArea(page))
        await expectNoRulesText(page)
    })

    test('keeps the controls at the left, Pass right after Bid, and the box at most 110 px at 1280', async ({
        page
    }) => {
        await createGame(page)
        const box = await actionArea(page).boundingBox()
        if (!box) throw Error('No action box')
        expect(box.height).toBeLessThanOrEqual(110)
        const bid = await button(page, /^Bid \$\d+$/).boundingBox()
        const pass = await button(page, 'Pass').boundingBox()
        if (!bid || !pass) throw Error('No controls')
        expect(pass.x - (bid.x + bid.width)).toBeLessThan(12)
        expect(pass.x + pass.width).toBeLessThan(box.x + box.width - 200)
    })

    test('play through by hand to the first turn', async ({ page }) => {
        await createGame(page)
        await playInitialAuctionsByHand(page)
        await expect(band(page)).toHaveText('Pick an action')
        const held = await table(page)
            .getByRole('region', { name: 'Railroads' })
            .getByRole('img', { name: /^Certificates: / })
            .allTextContents()
        expect(held).toHaveLength(5)
    })
})

test.describe('the T&P opening', () => {
    test('goes straight into its auction in the middle of the turn, its band black, the turn player to bid', async ({
        page
    }) => {
        let position = edited(openedPosition(), (state) => {
            const [target, ...rest] = state.ranchesOnMap
            state.ranchesOnMap = [target, ...rest.slice(5)]
            state.railroad(RailroadId.KATY).track.push(target)
        })
        const turnPlayer = position.state.activePlayerIds[0]
        const target = position.state.ranchesOnMap[0]
        position = act(position, { type: ActionType.ChooseRanch, hexId: target })
        await openPosition(page, position)
        await expect(band(page)).toContainText('T&P opens')
        await expect(band(page)).toContainText(/Opening auction · One share/i)
        await expect(band(page)).toContainText('minimum $2')
        await expect(band(page)).toHaveCSS('background-color', 'rgb(29, 29, 29)')
        const ringed = actionArea(page).locator('.token.now')
        await expect(ringed).toHaveAttribute('data-seat', turnPlayer)
        await expect(map(page).locator(`[data-cube="TP"][data-hex="${DALLAS}"]`)).toHaveCount(1)
        const card = table(page).locator('[data-railroad="TP"]').first()
        await expect(card).not.toContainText('Not open')
        await expect(card).toContainText('Income $2')
        await expect(button(page, 'Bid $2')).toBeVisible()
    })
})

test.describe('Go West', () => {
    test('shows first in the row with its payout a share, End track last, and leaves the card Gone West', async ({
        page
    }) => {
        let position = edited(openedPosition(), (state) => {
            state.railroad(RailroadId.GHH).track.push(ALBUQUERQUE)
        })
        position = act(position, { type: ActionType.ChooseTrack, railroadId: RailroadId.GHH })
        await openPosition(page, position)
        const perShare = await session(page, (s) => s.build?.goWestPerShare)
        expect(perShare).toBeGreaterThan(0)
        const row = actionArea(page).getByRole('button')
        await expect(row.first()).toHaveText(`Go West · $${perShare} a share`)
        await expect(row.last()).toHaveText('End track')
        await expect(actionArea(page).getByText('or choose a lit hex')).toBeVisible()
        await press(page, row.first())
        const card = table(page).locator('[data-railroad="GHH"]').first()
        await expect(card).toContainText(/Gone West/i)
        await expect(card).not.toContainText('Treasury')
        await expect(card).not.toContainText('Track')
    })
})
