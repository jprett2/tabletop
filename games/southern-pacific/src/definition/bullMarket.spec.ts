import { describe, expect, it } from 'vitest'
import { ActionSource } from '@tabletop/common'
import { RailroadId } from '../maps/types.js'
import { AuctionKind } from '../model/auction.js'
import { bullMarketCardTaker } from '../model/bullMarketRules.js'
import { HydratedSpGameState, type SpGameState } from '../model/gameState.js'
import { RAILROAD_ORDER } from '../model/railroads.js'
import { Table, playerData, railroadData, operateAt } from '../testing/table.js'
import { ActionType } from './actions.js'
import { MachineState } from './states.js'

type Setting = {
    cash: Record<string, number>
    presidents: Partial<Record<RailroadId, string>>
    holderId?: string
}

// Every railroad sold to its President alone (Dana where the setting names nobody), each
// player's cash as given, and the first round's GH&H about to finish paying dividends.
function arrange(state: SpGameState, { cash, presidents, holderId }: Setting) {
    for (const railroadId of RAILROAD_ORDER) {
        const presidentId = presidents[railroadId] ?? 'dana'
        Object.assign(railroadData(state, railroadId), { owners: [presidentId], presidentId })
    }
    for (const [playerId, amount] of Object.entries(cash)) {
        playerData(state, playerId).cash = amount
    }
    state.bullMarketHolderId = holderId
    state.roundManager.series = [{ type: 'round', start: 0, number: 1 }]
    operateAt(state, RailroadId.GHH, MachineState.PayingDividends)
}

function tableAt(count: number, setting: Setting): Table {
    const table = new Table(count)
    table.setUp((state) => arrange(state, setting))
    return table
}

function cardTaker(count: number, setting: Setting): string {
    return bullMarketCardTaker(new HydratedSpGameState(tableAt(count, setting).state))
}

function table4StartPlayer(): string {
    return new Table(4).state.startPlayerId
}

function finishOperations(table: Table) {
    const [presidentId] = table.state.activePlayerIds
    return table.play(presidentId, { type: ActionType.SkipStep, railroadId: RailroadId.GHH })
}

// The Bull Market example with three players: Dana and Rhys tie as the poorest, and Dana, the
// SP's President, takes the card. Rhys presides over the MKT.
const EXAMPLE: Setting = {
    cash: { dana: 10, rhys: 10, ann: 20 },
    presidents: { [RailroadId.SP]: 'dana', [RailroadId.MKT]: 'rhys', [RailroadId.MP]: 'ann' }
}

function exampleOffer(): Table {
    const table = tableAt(3, EXAMPLE)
    finishOperations(table)
    table.play('dana', { type: ActionType.OfferBullShare, railroadId: RailroadId.MKT })
    return table
}

describe('the Bull Market example (rules interpretations: the Bull Market card, Bull Market auctions)', () => {
    it('gives the card to the SP’s President of the two tied poorest players in the first Bull Market', () => {
        const table = tableAt(3, EXAMPLE)
        const processed = finishOperations(table)
        expect(processed.map((action) => [action.type, action.source])).toEqual([
            [ActionType.SkipStep, ActionSource.User],
            [ActionType.AwardBullMarketCard, ActionSource.System]
        ])
        expect(processed[1]).toMatchObject({
            metadata: { holderId: 'dana', poorestPlayerIds: ['dana', 'rhys'], round: 1 }
        })
        expect(processed[1]).not.toHaveProperty('metadata.formerHolderId')
        expect(table.state.bullMarketHolderId).toBe('dana')
        expect(table.state.machineState).toBe(MachineState.BullMarketOffer)
        expect(table.state.activePlayerIds).toEqual(['dana'])
        expect(table.validActions('dana')).toEqual([
            ActionType.OfferBullShare,
            ActionType.PassOffer
        ])
    })

    it('runs the offered MKT share once around from the offerer’s left: Rhys bids $4, Ann $5, Dana passes, and Ann pays $5', () => {
        const table = exampleOffer()
        expect(table.state.machineState).toBe(MachineState.BullMarketAuction)
        expect(table.state.auction).toMatchObject({
            kind: AuctionKind.BullMarket,
            railroadId: RailroadId.MKT,
            bidding: {
                auctioneerId: 'dana',
                participants: [
                    { playerId: 'rhys', passed: false },
                    { playerId: 'ann', passed: false },
                    { playerId: 'dana', passed: false }
                ]
            }
        })
        expect(table.state.activePlayerIds).toEqual(['rhys'])
        expect(table.validActions('rhys')).toEqual([ActionType.PlaceBid, ActionType.PassBid])

        table.play('rhys', { type: ActionType.PlaceBid, amount: 4 })
        table.play('ann', { type: ActionType.PlaceBid, amount: 5 })
        const processed = table.play('dana', { type: ActionType.PassBid })
        expect(processed[1]).toMatchObject({
            type: ActionType.AwardShare,
            metadata: {
                sale: {
                    railroadId: RailroadId.MKT,
                    kind: AuctionKind.BullMarket,
                    buyerId: 'ann',
                    price: 5,
                    becamePresident: false
                }
            }
        })
        const state = table.hydrated
        expect(state.railroad(RailroadId.MKT)).toMatchObject({
            treasury: 5,
            owners: ['rhys', 'ann'],
            presidentId: 'rhys'
        })
        expect(state.getPlayerState('ann').cash).toBe(15)
        expect(state.auction).toBeUndefined()
        expect(state.machineState).toBe(MachineState.BullMarketOffer)
        expect(state.activePlayerIds).toEqual(['rhys'])
    })
})

describe('Bull Market auctions (rules interpretations: Bull Market auctions, a Bull Market share nobody bids on)', () => {
    it('takes one bid or pass from each player, each bid above the last, $0 allowed', () => {
        const table = exampleOffer()
        table.play('rhys', { type: ActionType.PlaceBid, amount: 0 })
        expect(() => table.play('ann', { type: ActionType.PlaceBid, amount: 0 })).toThrow()
        expect(() => table.play('rhys', { type: ActionType.PlaceBid, amount: 1 })).toThrow()
        table.play('ann', { type: ActionType.PassBid })
        table.play('dana', { type: ActionType.PlaceBid, amount: 1 })
        expect(table.hydrated.railroad(RailroadId.MKT).owners).toEqual(['rhys', 'dana'])
    })

    it('lets the offerer buy with the last bid when nobody else bids, even at $0', () => {
        const table = exampleOffer()
        table.play('rhys', { type: ActionType.PassBid })
        table.play('ann', { type: ActionType.PassBid })
        table.play('dana', { type: ActionType.PlaceBid, amount: 0 })
        expect(table.hydrated.railroad(RailroadId.MKT).owners).toEqual(['rhys', 'dana'])
        expect(table.hydrated.getPlayerState('dana').cash).toBe(10)
    })

    it('leaves the share unsold when nobody bids, the offerer included', () => {
        const table = exampleOffer()
        table.play('rhys', { type: ActionType.PassBid })
        table.play('ann', { type: ActionType.PassBid })
        const processed = table.play('dana', { type: ActionType.PassBid })
        expect(processed.map((action) => [action.type, action.source])).toEqual([
            [ActionType.PassBid, ActionSource.User],
            [ActionType.NoSale, ActionSource.System]
        ])
        expect(processed[1]).toMatchObject({
            metadata: { railroadId: RailroadId.MKT, offererId: 'dana', round: 1 }
        })
        const state = table.hydrated
        expect(state.railroad(RailroadId.MKT)).toMatchObject({ treasury: 0, owners: ['rhys'] })
        expect(state.auction).toBeUndefined()
        expect(state.machineState).toBe(MachineState.BullMarketOffer)
        expect(state.activePlayerIds).toEqual(['rhys'])
    })

    it('passes out a player who cannot afford the next bid', () => {
        const table = tableAt(3, { ...EXAMPLE, cash: { dana: 3, rhys: 3, ann: 4 } })
        finishOperations(table)
        table.play('dana', { type: ActionType.OfferBullShare, railroadId: RailroadId.MKT })
        const [bid] = table.play('rhys', { type: ActionType.PlaceBid, amount: 3 })
        expect(bid).toMatchObject({ metadata: { withdrawnPlayerIds: ['dana'] } })
        expect(table.state.activePlayerIds).toEqual(['ann'])
        table.play('ann', { type: ActionType.PassBid })
        expect(table.hydrated.railroad(RailroadId.MKT).owners).toEqual(['rhys', 'rhys'])
    })

    it('moves the Presidency when the buyer now holds more shares than the President', () => {
        const table = tableAt(3, EXAMPLE)
        table.setUp((state) => {
            railroadData(state, RailroadId.MKT).owners = ['rhys', 'ann']
        })
        finishOperations(table)
        table.play('dana', { type: ActionType.OfferBullShare, railroadId: RailroadId.MKT })
        table.play('rhys', { type: ActionType.PassBid })
        table.play('ann', { type: ActionType.PlaceBid, amount: 1 })
        const [, award] = table.play('dana', { type: ActionType.PassBid })
        expect(award).toMatchObject({
            metadata: { sale: { buyerId: 'ann', becamePresident: true, formerPresidentId: 'rhys' } }
        })
        expect(table.hydrated.railroad(RailroadId.MKT).presidentId).toBe('ann')
    })
})

describe('Bull Market offers (rules interpretations: Bull Market offers)', () => {
    it('go once to each player clockwise from the card holder, then the round’s Bull Market is over', () => {
        const table = tableAt(3, EXAMPLE)
        finishOperations(table)
        table.play('dana', { type: ActionType.PassOffer })
        expect(table.state.activePlayerIds).toEqual(['rhys'])
        table.play('rhys', { type: ActionType.PassOffer })
        expect(table.state.activePlayerIds).toEqual(['ann'])
        const processed = table.play('ann', { type: ActionType.PassOffer })
        expect(processed.map((action) => action.type)).toEqual([
            ActionType.PassOffer,
            ActionType.EndRound
        ])
        expect(table.state.machineState).toBe(MachineState.OfferingStock)
    })

    it('may be of any railroad with an unsold share, and of no other', () => {
        const table = tableAt(3, EXAMPLE)
        table.setUp((state) => {
            railroadData(state, RailroadId.TP).owners = ['dana', 'dana', 'rhys', 'ann', 'ann']
        })
        finishOperations(table)
        expect(() =>
            table.play('dana', { type: ActionType.OfferBullShare, railroadId: RailroadId.TP })
        ).toThrow()
        expect(() =>
            table.play('rhys', { type: ActionType.OfferBullShare, railroadId: RailroadId.MP })
        ).toThrow()
        table.play('dana', { type: ActionType.OfferBullShare, railroadId: RailroadId.MP })
        expect(table.state.auction?.railroadId).toBe(RailroadId.MP)
    })

    it('are skipped once no railroad has an unsold share', () => {
        const table = tableAt(3, EXAMPLE)
        table.setUp((state) => {
            for (const railroad of state.railroads) {
                railroad.owners = Array.from({ length: 5 }, () => railroad.presidentId ?? 'dana')
            }
        })
        const processed = finishOperations(table)
        expect(processed.map((action) => action.type)).toEqual([
            ActionType.SkipStep,
            ActionType.AwardBullMarketCard,
            ActionType.EndRound,
            ActionType.EndGame
        ])
        expect(table.state.machineState).toBe(MachineState.EndOfGame)
    })
})

describe('the Bull Market card (rules interpretations: the Bull Market card)', () => {
    it('goes to the poorest player', () => {
        expect(cardTaker(4, { cash: { dana: 9, rhys: 4, ann: 7, tovah: 5 }, presidents: {} })).toBe(
            'rhys'
        )
    })

    it('goes, in the first Bull Market, to the tied player presiding over the earliest railroad', () => {
        const setting: Setting = {
            cash: { dana: 9, rhys: 2, ann: 7, tovah: 2 },
            presidents: {
                [RailroadId.TP]: 'rhys',
                [RailroadId.MP]: 'tovah',
                [RailroadId.SP]: 'ann'
            }
        }
        expect(cardTaker(4, setting)).toBe('rhys')
    })

    it('goes, in the first Bull Market with no tied President, to the tied player nearest clockwise from the start player, the start player first', () => {
        const setting: Setting = {
            cash: { dana: 9, rhys: 8, ann: 2, tovah: 2 },
            presidents: Object.fromEntries(RAILROAD_ORDER.map((railroadId) => [railroadId, 'rhys']))
        }
        expect(table4StartPlayer()).toBe('dana')
        expect(cardTaker(4, setting)).toBe('ann')
        expect(cardTaker(4, { ...setting, cash: { dana: 2, rhys: 8, ann: 9, tovah: 2 } })).toBe(
            'dana'
        )
    })

    it('goes, in a later tie, to the tied player nearest clockwise from the holder’s left, past a tied holder', () => {
        const setting: Setting = {
            cash: { dana: 2, rhys: 9, ann: 2, tovah: 8 },
            presidents: {},
            holderId: 'ann'
        }
        expect(cardTaker(4, setting)).toBe('dana')
        expect(cardTaker(4, { ...setting, cash: { dana: 2, rhys: 9, ann: 2, tovah: 2 } })).toBe(
            'tovah'
        )
    })

    it('stays with the holder in a later Bull Market only when no other player is as poor', () => {
        expect(
            cardTaker(4, {
                cash: { dana: 5, rhys: 9, ann: 2, tovah: 8 },
                presidents: {},
                holderId: 'ann'
            })
        ).toBe('ann')
    })

    it('records who held it before', () => {
        const table = tableAt(4, {
            cash: { dana: 5, rhys: 9, ann: 2, tovah: 8 },
            presidents: {},
            holderId: 'tovah'
        })
        const [, award] = finishOperations(table)
        expect(award).toMatchObject({
            metadata: { holderId: 'ann', formerHolderId: 'tovah', poorestPlayerIds: ['ann'] }
        })
    })

    it('records the cash the poorest player holds as they take it', () => {
        const table = tableAt(4, {
            cash: { dana: 5, rhys: 9, ann: 2, tovah: 8 },
            presidents: {},
            holderId: 'tovah'
        })
        const [, award] = finishOperations(table)
        expect(award).toMatchObject({ metadata: { holderId: 'ann', holderCash: 2 } })
    })
})
