import { describe, expect, it } from 'vitest'
import { ActionType } from '../definition/actions.js'
import { Definition } from '../definition/definition.js'
import { MachineState } from '../definition/states.js'
import { RailroadId } from '../maps/types.js'
import { startHydratedGame } from '../testing/games.js'
import { firstRound } from '../testing/initialAuctions.js'
import { finishRound, placeEveryCube, playPlainly } from '../testing/rounds.js'
import { operateAt, railroadData, type Table } from '../testing/table.js'
import { poorestPlayerIds } from './bullMarketRules.js'
import {
    BUILDS_PER_OPERATION,
    BUYS_PER_OPERATION,
    SHARES_PER_RAILROAD,
    TRACK_CUBES_PER_RAILROAD,
    cityValue,
    startingCash
} from './economy.js'
import { SpGameState } from './gameState.js'
import { RAILROAD_ORDER } from './railroads.js'
import { addShareholder, maximumDividendPerShare } from './shares.js'
import { winnerId } from './standings.js'
import { LINK_COST } from './track.js'

// Walks the rules section by section, checking that each has its rule method; the specs named in
// the rules interpretations hold the detail.

function money(table: Table): number {
    const cash = table.state.players.reduce((sum, player) => sum + player.cash, 0)
    const treasuries = table.state.railroads.reduce((sum, railroad) => sum + railroad.treasury, 0)
    return cash + treasuries
}

describe('components', () => {
    it('has six railroads in Railroad Order, five shares and fifteen track cubes each', () => {
        expect(RAILROAD_ORDER).toEqual([
            RailroadId.SP,
            RailroadId.TP,
            RailroadId.MP,
            RailroadId.MKT,
            RailroadId.SLSF,
            RailroadId.GHH
        ])
        expect(SHARES_PER_RAILROAD * RAILROAD_ORDER.length).toBe(30)
        expect(TRACK_CUBES_PER_RAILROAD).toBe(15)
    })

    it('keeps no bank: money comes from and goes to an unlimited bank (rules interpretations: the bank is unlimited)', () => {
        expect(Object.keys(SpGameState.properties)).not.toContain('bank')
        const table = firstRound()
        const before = money(table)
        table.play('tovah', { type: ActionType.SkipStep, railroadId: RailroadId.SP })
        const [linkId] = table.hydrated.buildableLinks(RailroadId.SP)
        table.play('tovah', { type: ActionType.BuildTrack, railroadId: RailroadId.SP, linkId })
        expect(money(table)).toBe(before - LINK_COST)
        table.play('tovah', { type: ActionType.FinishTrack, railroadId: RailroadId.SP })
        const income = table.hydrated.income(RailroadId.SP)
        table.play('tovah', {
            type: ActionType.PayDividends,
            railroadId: RailroadId.SP,
            perShare: 1
        })
        expect(money(table)).toBe(before - LINK_COST + income)
    })
})

describe('setup (rules interpretations: who starts the initial auctions)', () => {
    it('gives each player the starting cash for the player count, empty treasuries and $3 of income each', () => {
        expect([3, 4, 5].map(startingCash)).toEqual([33, 25, 20])
        const state = startHydratedGame(4)
        expect(state.players.every((player) => player.cash === 25)).toBe(true)
        expect(state.railroads.every((railroad) => railroad.treasury === 0)).toBe(true)
        expect(state.incomes().every(({ income }) => income === 3)).toBe(true)
        expect(state.startPlayerId).toBe(state.turnManager.turnOrder[0])
    })
})

describe('initial auctions (rules interpretations: bidding, the opener must open, the free first link)', () => {
    it('auctions the railroads in Railroad Order, opening at $0, each followed by a free link out of its home city', () => {
        const state = startHydratedGame(4)
        expect(state.nextInitialAuctionRailroadId()).toBe(RailroadId.SP)
        expect(state.smallestBid()).toBe(0)
        expect(state.homeLinks(RailroadId.SP).length).toBeGreaterThan(0)
        expect(state.homeLinks(RailroadId.SP)).toContain('beaumont~houston')
    })
})

describe('a round (rules interpretations: steps in order, each at most once)', () => {
    it('operates each railroad once in Railroad Order, then holds the Bull Market, then the end check', () => {
        const table = firstRound()
        const operating: string[] = []
        playPlainly(table, (state) => {
            const railroadId = state.operation?.railroadId
            if (railroadId !== undefined && operating.at(-1) !== railroadId) {
                operating.push(railroadId)
            }
            return state.machineState === MachineState.BullMarketOffer
        })
        expect(operating).toEqual(RAILROAD_ORDER)
        finishRound(table)
        expect(table.actions.slice(-2).map((action) => action.type)).toEqual([
            ActionType.PassOffer,
            ActionType.EndRound
        ])
    })
})

describe('Offer Stock (rules interpretations: presidency)', () => {
    it('moves the Presidency only to a player with strictly more shares', () => {
        const railroad = {
            id: RailroadId.SP,
            treasury: 0,
            owners: ['dana', 'rhys'],
            presidentId: 'dana'
        }
        expect(addShareholder(railroad, 'rhys')).toBe(true)
        expect(railroad.presidentId).toBe('rhys')
        expect(addShareholder(railroad, 'dana')).toBe(false)
        expect(railroad.presidentId).toBe('rhys')
    })
})

describe('Build/Buy Track (rules interpretations: what a railroad reaches, building costs $5, build and buy limits, a sale must leave the seller connected)', () => {
    it('builds for $5 only from what the railroad reaches, three builds and three buys an operation', () => {
        expect([LINK_COST, BUILDS_PER_OPERATION, BUYS_PER_OPERATION]).toEqual([5, 3, 3])
        const state = firstRound().hydrated
        const reach = state.reach(RailroadId.SP)
        expect(
            state
                .buildableLinks(RailroadId.SP)
                .every((linkId) => state.map.link(linkId).ends.some((cityId) => reach.has(cityId)))
        ).toBe(true)
        expect(state.buyableLinks(RailroadId.SP)).toContain('galveston~houston')
        expect(state.saleKeepsConnected('galveston~houston')).toBe(true)
    })
})

describe('Pay Dividends (rules interpretations: the dividend amount, only players’ shares are paid)', () => {
    it('bounds the dividend by the treasury with income, divided by the shares players hold', () => {
        expect(maximumDividendPerShare(13, 3)).toBe(4)
        const table = firstRound()
        table.setUp((state) => {
            Object.assign(railroadData(state, RailroadId.MKT), {
                treasury: 2,
                owners: ['ann', 'rhys']
            })
            operateAt(state, RailroadId.MKT, MachineState.PayingDividends)
        })
        const state = table.hydrated
        expect(state.maximumDividendPerShare(RailroadId.MKT)).toBe(
            Math.floor((2 + state.income(RailroadId.MKT)) / 2)
        )
    })
})

describe('Bull Market (rules interpretations: the Bull Market card, Bull Market offers)', () => {
    it('finds the poorest players in seat order for the card', () => {
        const table = firstRound()
        expect(poorestPlayerIds(table.hydrated)).toEqual(['ann'])
        playPlainly(table, (state) => state.machineState === MachineState.BullMarketOffer)
        expect(table.state.bullMarketHolderId).toBe('ann')
        expect(table.state.activePlayerIds).toEqual(['ann'])
    })
})

describe('income (rules interpretations: what a railroad reaches, income follows the rule, no income cap)', () => {
    it('pays $3, $2, $1 by how many railroads reach a city, summed over every city a railroad reaches, with no maximum', () => {
        expect([1, 2, 3, 4].map(cityValue)).toEqual([3, 2, 1, 1])
        const table = firstRound()
        table.setUp((state) => placeEveryCube(state, RailroadId.SP))
        const state = table.hydrated
        const sum = [...state.reach(RailroadId.SP)].reduce(
            (total, cityId) => total + state.cityIncome(cityId),
            0
        )
        expect(state.income(RailroadId.SP)).toBe(sum)
        expect(sum).toBeGreaterThan(30)
    })
})

describe('end and winning (rules interpretations: end conditions, most cash wins; final ties)', () => {
    it('checks the end conditions on the state and names the winner by cash and the Bull Market card', () => {
        const table = firstRound()
        table.setUp((state) => placeEveryCube(state, RailroadId.GHH))
        expect(table.hydrated.railroadsOutOfCubes()).toEqual([RailroadId.GHH])
        expect(table.hydrated.endConditionMet()).toBe(true)
        finishRound(table)
        expect(table.state.winningPlayerIds).toEqual([winnerId(table.hydrated)])
    })
})

describe('information (rules interpretations: everything is public)', () => {
    it('registers no visibility, so cash, shares and treasuries are open to every player', () => {
        expect(Definition.runtime.visibility).toBeUndefined()
    })
})
