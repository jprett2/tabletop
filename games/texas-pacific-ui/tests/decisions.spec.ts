import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    button,
    createGame,
    expectNoRulesText,
    expectReadable,
    failOnPageErrors,
    header,
    map,
    press,
    session,
    settle
} from './table.js'

failOnPageErrors()

// Plays the initial auctions through the session: the GH&H to its first bidder at $12, each other
// railroad at its smallest bid, every other seat passing. The GH&H's buyer then picks an action.
async function openFirstTurn(page: Page) {
    for (let step = 0; step < 40; step++) {
        const bidding = await session(page, (s) => s.gameState.machineState === 'ShareBidding')
        if (!bidding) break
        await session(page, (s) => {
            const auction = s.auction
            const opened = auction?.seats.some((seat) => seat.bid !== undefined) ?? false
            if (opened || !auction) return s.passBid()
            return s.placeBid(auction.railroadId === 'GHH' ? 12 : auction.smallestBid)
        })
        await settle(page)
    }
    await expect(actionArea(page).getByTestId('band')).toHaveText('Pick an action')
}

function band(page: Page) {
    return actionArea(page).getByTestId('band')
}

function undo(page: Page) {
    return page.locator('[data-game-ui="texas-pacific"] .header').getByRole('button', {
        name: 'Undo'
    })
}

test.describe('Pick an action', () => {
    test('offers Stock, Ranch and Track, each with its track, and Undo pops a staged choice', async ({
        page
    }) => {
        await createGame(page)
        await openFirstTurn(page)
        await expect(header(page)).toHaveText(/Your turn/i)
        for (const name of ['Stock, 0 of 3', 'Ranch, 0 of 4', 'Track, 0 of 5']) {
            await expect(button(page, name)).toBeEnabled()
        }
        await press(page, button(page, 'Track, 0 of 5'))
        await expect(band(page)).toHaveText('Track')
        await expect(button(page, /^GHH/)).toHaveText(/GHH\s*Treasury \$12/)
        await expect(button(page, 'Build nothing')).toBeVisible()
        await press(page, undo(page))
        await expect(band(page)).toHaveText('Pick an action')
        await expectReadable(actionArea(page))
        await expectNoRulesText(page)
    })
})

test.describe('Stock', () => {
    test('offers each affordable certificate with its minimum, then the opening bid from it', async ({
        page
    }) => {
        await createGame(page)
        await openFirstTurn(page)
        await press(page, button(page, 'Stock, 0 of 3'))
        await expect(band(page)).toHaveText('Stock')
        const offers = await session(page, (s) => s.shareOffers)
        expect(offers.map((offer) => offer.railroadId)).not.toContain('TP')
        for (const offer of offers) {
            const short = offer.railroadId === 'TP' ? 'T&P' : offer.railroadId
            await expect(button(page, new RegExp(`^${short}`))).toHaveText(
                new RegExp(`min \\$${offer.minimum}`)
            )
        }
        const katy = offers.find((offer) => offer.railroadId === 'KATY')
        if (!katy) throw Error('KATY is offered')
        await press(page, button(page, /^KATY/))
        await expect(band(page)).toContainText('KATY')
        await expect(band(page)).toContainText(/Stock · One share/i)
        await expect(band(page)).toContainText(`minimum $${katy.minimum}`)
        await expect(button(page, `Bid $${katy.minimum}`)).toBeVisible()
        await press(page, button(page, 'Raise bid'))
        await press(page, button(page, `Bid $${katy.minimum + 1}`))
        await expect
            .poll(() => session(page, (s) => s.gameState.shareAuction?.bidding.highBid))
            .toBe(katy.minimum + 1)
        await press(page, undo(page))
        await expect(band(page)).toContainText(`minimum $${katy.minimum}`)
        await press(page, undo(page))
        await expect(band(page)).toHaveText('Stock')
    })
})

test.describe('Track', () => {
    test('builds with the band counting down, End track last, and passes the turn on', async ({
        page
    }) => {
        await createGame(page)
        await openFirstTurn(page)
        const turnPlayer = await session(
            page,
            (s) => s.gameState.turnManager.currentTurn()?.playerId
        )
        await press(page, button(page, 'Track, 0 of 5'))
        await press(page, button(page, /^GHH/))
        await expect(band(page)).toContainText('GHH')
        await expect(band(page)).toContainText(/Track · 3 builds left/i)
        await expect(band(page)).toContainText('Treasury $12')
        await expect(actionArea(page).getByText('Choose a lit hex')).toBeVisible()
        const row = actionArea(page).getByRole('button')
        await expect(row.last()).toHaveText('End track')
        await press(page, map(page).locator('g.pick[data-hex="houston"]'))
        await expect(band(page)).toContainText(/Track · 2 builds left/i)
        await expect(band(page)).toContainText('Treasury $10')
        await press(page, button(page, 'End track'))
        await expect
            .poll(() => session(page, (s) => s.gameState.turnManager.currentTurn()?.playerId))
            .not.toBe(turnPlayer)
        await expect(band(page)).toHaveText('Pick an action')
        const track = await session(page, (s) => s.decisions[2])
        expect(track.marker).toBe(1)
    })
})

test.describe('Ranch', () => {
    test('asks for a lit ranch with the count taken, and Take no ranch passes the turn on', async ({
        page
    }) => {
        await createGame(page)
        await openFirstTurn(page)
        await press(page, button(page, 'Ranch, 0 of 4'))
        await expect(band(page)).toContainText('Ranch · take a ranch')
        await expect(band(page)).toContainText('0 of 22 taken')
        await expect(actionArea(page).getByText('Choose a lit ranch')).toBeVisible()
        await press(page, button(page, 'Take no ranch'))
        await expect(band(page)).toHaveText('Pick an action')
        expect(await session(page, (s) => s.decisions[1].marker)).toBe(1)
    })
})
