import { expect, test, type Page } from '@playwright/test'
import { RailroadId } from '@tabletop/texas-pacific'
import {
    actionArea,
    createGame,
    expectNoRulesText,
    expectReadable,
    failOnPageErrors,
    header,
    playInitialAuctionsByHand,
    session,
    table
} from './table.js'
import {
    calledPosition,
    edited,
    finishedPosition,
    openPosition,
    openedPosition,
    startPosition
} from './scenario.js'

failOnPageErrors()

function players(page: Page) {
    return table(page).getByTestId('players')
}

function holdings(...playerIds: string[]): Record<string, number> {
    const shares: Record<string, number> = {}
    for (const playerId of playerIds) shares[playerId] = (shares[playerId] ?? 0) + 1
    return shares
}

test.describe('the Players tab', () => {
    test('shows each seat’s card in turn order with its cash, every railroad held with what it pays now, and the next dividend', async ({
        page
    }) => {
        await createGame(page)
        await playInitialAuctionsByHand(page)
        await table(page).getByRole('tab', { name: 'Players' }).click()
        const expected = await session(page, (s) =>
            s.gameState.turnManager.turnOrder.map((playerId) => ({
                name: s.getPlayerName(playerId),
                cash: s.gameState.getPlayerState(playerId).cash,
                held: s.gameState.railroads
                    .filter((railroad) => (railroad.shares[playerId] ?? 0) > 0)
                    .map((railroad) => railroad.id)
            }))
        )
        const cards = players(page).locator('section.player')
        await expect(cards).toHaveCount(4)
        // Every seat's cash shows on its card, to every viewer.
        for (const [index, seat] of expected.entries()) {
            const card = cards.nth(index)
            await expect(card).toHaveAccessibleName(seat.name)
            await expect(card.locator('.cash')).toHaveText(`Cash $${seat.cash}`)
            await expect(card.locator('.line')).toHaveCount(seat.held.length)
            for (const amount of await card.locator('.line .amount').all()) {
                await expect(amount).toHaveText(/^\+\$\d+$/)
            }
            await expect(card.locator('.total')).toHaveText(/^Next dividend\s*\+\$\d+$/)
        }
        await expectReadable(players(page))
        await expectNoRulesText(page)
    })

    test('marks the seat to act “to act”, and only that one', async ({ page }) => {
        await createGame(page)
        await table(page).getByRole('tab', { name: 'Players' }).click()
        const bidder = await session(page, (s) =>
            s.getPlayerName(s.gameState.activePlayerIds[0] ?? '')
        )
        const acting = players(page).locator('section.player.acting')
        await expect(acting).toHaveCount(1)
        await expect(acting).toHaveAccessibleName(bidder)
        await expect(acting.locator('.to-act')).toHaveText('to act')
        await expect(players(page).locator('.to-act')).toHaveCount(1)
    })
})

test.describe('the end panel', () => {
    test('names the winner in the band with the round, then ranks every player by cash, the winner outlined', async ({
        page
    }) => {
        await openPosition(page, finishedPosition({ dana: 92, rhys: 53, ann: 55, tovah: 68 }))
        await expect(header(page)).toHaveText(/Game over/i)
        const end = actionArea(page).getByTestId('game-end')
        await expect(end.getByTestId('band')).toHaveText(/^Dana wins\s*Game over after round \d+$/)
        const round = await session(page, (s) => s.gameState.round() - 1)
        await expect(end.getByTestId('band')).toContainText(`Game over after round ${round}`)
        const ranks = end.getByRole('listitem')
        await expect(ranks).toHaveCount(4)
        await expect(ranks.nth(0)).toHaveAccessibleName('1. Dana $92')
        await expect(ranks.nth(1)).toHaveAccessibleName('2. Tovah $68')
        await expect(ranks.nth(2)).toHaveAccessibleName('3. Ann $55')
        await expect(ranks.nth(3)).toHaveAccessibleName('4. Rhys $53')
        await expect(end.locator('.rank.winner')).toHaveCount(1)
        await expect(end.locator('.rank.winner')).toHaveAccessibleName('1. Dana $92')
        await expect(end.locator('.tiebreak')).toHaveCount(0)
        await expect(table(page).getByRole('button', { name: 'Undo' })).toHaveCount(0)
        await expectReadable(end)
        await expectNoRulesText(page)
    })

    test('adds one tiebreak line when cash ties', async ({ page }) => {
        await openPosition(
            page,
            finishedPosition({ dana: 71, rhys: 40, ann: 71, tovah: 30 }, (state) => {
                state.railroad(RailroadId.KATY).shares = holdings('dana', 'rhys')
            })
        )
        const end = actionArea(page).getByTestId('game-end')
        await expect(end.getByTestId('band')).toContainText('Ann wins')
        await expect(end.locator('.tiebreak')).toHaveText('Tied at $71: fewer shares')
        await expect(end.getByRole('listitem').nth(1)).toHaveAccessibleName('2. Dana $71')
    })

    test('names every winner of a shared win and outlines each', async ({ page }) => {
        await openPosition(
            page,
            finishedPosition({ dana: 64, rhys: 40, ann: 64, tovah: 30 }, (state) => {
                state.railroad(RailroadId.GHH).shares = holdings('dana')
                state.railroad(RailroadId.KATY).shares = holdings('rhys')
                state.railroad(RailroadId.MP).shares = holdings('ann')
                state.railroad(RailroadId.SP).shares = holdings('tovah')
            })
        )
        const end = actionArea(page).getByTestId('game-end')
        await expect(end.getByTestId('band')).toContainText(
            /(Dana and Ann|Ann and Dana) share the win/
        )
        await expect(end.locator('.tiebreak')).toHaveText('Tied at $64: same shares and ranches')
        await expect(end.locator('.rank.winner')).toHaveCount(2)
    })
})

test.describe('the end panel of a called game', () => {
    test('a game called with no winner says so, and names or outlines nobody, though Dana leads on cash', async ({
        page
    }) => {
        const leading = edited(openedPosition(), (state) => {
            for (const player of state.players) player.cash = player.playerId === 'dana' ? 90 : 20
        })
        await openPosition(
            page,
            calledPosition(leading, {
                initiatorPlayerId: 'rhys',
                approvingPlayerIds: ['dana', 'rhys', 'ann', 'tovah'],
                decliningPlayerIds: []
            })
        )
        const end = actionArea(page).getByTestId('game-end')
        await expect(end).toContainText('The game was called with no winner.')
        await expect(end).not.toContainText('wins')
        await expect(end).not.toContainText('Game over after round')
        await expect(end.locator('.rank.winner')).toHaveCount(0)
        await expectNoRulesText(page)
    })

    test('a concession names the seat conceded to, though the conceding seat leads on cash', async ({
        page
    }) => {
        const leading = edited(startPosition(['Dana', 'Rhys']), (state) => {
            for (const player of state.players) player.cash = player.playerId === 'dana' ? 50 : 20
        })
        await openPosition(
            page,
            calledPosition(leading, {
                initiatorPlayerId: 'dana',
                declaredWinnerId: 'rhys',
                approvingPlayerIds: ['dana'],
                decliningPlayerIds: []
            })
        )
        const end = actionArea(page).getByTestId('game-end')
        await expect(end).toContainText('Rhys wins.')
        await expect(end).not.toContainText('Dana wins')
        await expect(end.locator('.rank.winner')).toHaveCount(0)
    })
})
