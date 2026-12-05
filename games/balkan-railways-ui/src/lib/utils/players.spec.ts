import { describe, expect, it } from 'vitest'
import { GameResult } from '@tabletop/common'
import { ActionSpace, ActionType } from '@tabletop/balkan-railways'
import { HEX, act, edited, hydrated, startTable, withTrack } from '$lib/testing/sessionHarness.js'
import { playerCards } from './players.js'

describe('the players panel', () => {
    it('lists the players in turn order with cash, income, loans, interest due, cubes and last action', () => {
        const table = edited(startTable(4), (state) => {
            const dana = state.getPlayerState('dana')
            dana.cash = 52
            dana.income = 29
            dana.loans = 4
        })
        const cards = playerCards(hydrated(table))
        expect(cards.map((card) => card.playerId)).toEqual(['dana', 'rhys', 'ann', 'tovah'])
        expect(cards[0]).toMatchObject({
            cash: 52,
            income: 29,
            loans: 4,
            interest: 4,
            cubes: 29,
            lastAction: ActionSpace.Expand,
            toAct: true,
            out: false,
            insolvent: false,
            claimer: false
        })
        expect(cards.filter((card) => card.toAct).map((card) => card.playerId)).toEqual(['dana'])
    })

    it('counts the cubes left after a build and lists the cards a player holds', () => {
        const bought = act(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Purchase }),
            { type: ActionType.PurchaseInterest, cardId: 'card.ljubljana' }
        )
        const table = withTrack(bought, { rhys: [HEX.trieste, HEX.ljubljana] })
        const [dana, rhys] = playerCards(hydrated(table))
        expect(dana.cards).toEqual([
            { cardId: 'card.ljubljana', name: 'Ljubljana', kind: 'major-city', status: 'held' }
        ])
        expect(rhys.cubes).toBe(27)
        expect(rhys.cards).toEqual([])
    })

    it('shows a player at 16 loans as insolvent, and a removed player as out, never both', () => {
        const table = edited(startTable(), (state) => {
            state.getPlayerState('rhys').loans = 16
            state.getPlayerState('ann').loans = 16
            state.out.push('ann')
        })
        const cards = playerCards(hydrated(table))
        expect(cards.find((card) => card.playerId === 'rhys')).toMatchObject({
            insolvent: true,
            out: false
        })
        expect(cards.find((card) => card.playerId === 'ann')).toMatchObject({
            insolvent: false,
            out: true
        })
    })

    it('tags the Orient Express’s claimer, and nobody is to act once the game is over', () => {
        const table = edited(startTable(), (state) => {
            state.orientExpress = {
                playerId: 'tovah',
                route: [{ playerId: 'tovah', hexIds: [HEX.trieste] }]
            }
        })
        const cards = playerCards(hydrated(table))
        expect(cards.filter((card) => card.claimer).map((card) => card.playerId)).toEqual(['tovah'])
        const ended = edited(table, (state) => {
            state.winningPlayerIds = ['tovah']
            state.result = GameResult.Win
        })
        expect(playerCards(hydrated(ended)).some((card) => card.toAct)).toBe(false)
    })
})
