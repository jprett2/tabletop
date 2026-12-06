import { describe, expect, it } from 'vitest'
import { GameResult } from '@tabletop/common'
import { ActionSpace, ActionType } from '@tabletop/iberian-railways'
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
            insolvent: false
        })
        expect(cards.filter((card) => card.toAct).map((card) => card.playerId)).toEqual(['dana'])
    })

    it('counts the cubes left after a build and lists the cards a player holds', () => {
        const bought = act(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Purchase }),
            { type: ActionType.PurchaseInterest, cardId: 'card.porto' }
        )
        const table = withTrack(bought, { rhys: [HEX.toledo, HEX.ciudadReal] })
        const [dana, rhys] = playerCards(hydrated(table))
        expect(dana.cards).toEqual([
            { cardId: 'card.porto', name: 'Porto', kind: 'major-city', status: 'held' }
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

    it('marks nobody to act once the game is over', () => {
        const table = startTable()
        const ended = edited(table, (state) => {
            state.winningPlayerIds = ['tovah']
            state.result = GameResult.Win
        })
        expect(playerCards(hydrated(ended)).some((card) => card.toAct)).toBe(false)
    })
})
