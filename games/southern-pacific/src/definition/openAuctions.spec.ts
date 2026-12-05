import { describe, expect, it } from 'vitest'
import { ActionSource } from '@tabletop/common'
import { HydratedAwardShare } from '../actions/awardShare.js'
import { HydratedPlaceBid } from '../actions/placeBid.js'
import { HydratedPassBid } from '../actions/passBid.js'
import { RailroadId } from '../maps/types.js'
import { AuctionKind } from '../model/auction.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { openShareAuction } from '../model/shareAuctionRules.js'
import { Table, playerData, railroadData } from '../testing/table.js'
import { ActionType } from './actions.js'
import { MachineState } from './states.js'

function bid(state: HydratedSpGameState, playerId: string, amount: number) {
    new HydratedPlaceBid({
        id: `bid-${playerId}-${amount}`,
        gameId: state.gameId,
        source: ActionSource.User,
        type: ActionType.PlaceBid,
        playerId,
        amount
    }).apply(state)
}

function pass(state: HydratedSpGameState, playerId: string) {
    new HydratedPassBid({
        id: `pass-${playerId}`,
        gameId: state.gameId,
        source: ActionSource.User,
        type: ActionType.PassBid,
        playerId
    }).apply(state)
}

function award(state: HydratedSpGameState): HydratedAwardShare {
    const action = new HydratedAwardShare({
        id: 'award',
        gameId: state.gameId,
        source: ActionSource.System,
        type: ActionType.AwardShare
    })
    action.apply(state)
    return action
}

describe('the initial auction example', () => {
    it('sells the SP for $16 after bids of $0, $10, $15 and $16: the winner pays the treasury and becomes President', () => {
        const table = new Table(4)
        table.play('dana', { type: ActionType.PlaceBid, amount: 0 })
        table.play('rhys', { type: ActionType.PlaceBid, amount: 10 })
        table.play('ann', { type: ActionType.PlaceBid, amount: 15 })
        table.play('tovah', { type: ActionType.PlaceBid, amount: 16 })
        table.play('dana', { type: ActionType.PassBid })
        table.play('rhys', { type: ActionType.PassBid })
        const processed = table.play('ann', { type: ActionType.PassBid })

        expect(processed.map((action) => action.type)).toEqual([
            ActionType.PassBid,
            ActionType.AwardShare
        ])
        expect(processed[1].source).toBe(ActionSource.System)
        expect(processed[1]).toMatchObject({
            metadata: {
                sale: {
                    railroadId: RailroadId.SP,
                    kind: AuctionKind.InitialAuction,
                    buyerId: 'tovah',
                    price: 16,
                    becamePresident: true
                },
                round: 0
            }
        })
        const state = table.hydrated
        expect(state.railroad(RailroadId.SP)).toEqual({
            id: RailroadId.SP,
            treasury: 16,
            owners: ['tovah'],
            presidentId: 'tovah'
        })
        expect(state.getPlayerState('tovah').cash).toBe(9)
        expect(state.auction).toBeUndefined()
        expect(state.machineState).toBe(MachineState.FreeBuild)
    })
})

describe('open bidding (rules interpretations: bidding, the opener must open)', () => {
    it('refuses the opener a pass before the first bid, so the opening bid may be $0 but must be made', () => {
        const table = new Table(4)
        expect(table.validActions('dana')).toEqual([ActionType.PlaceBid])
        expect(() => table.play('dana', { type: ActionType.PassBid })).toThrow()
        table.play('dana', { type: ActionType.PlaceBid, amount: 0 })
        expect(table.validActions('rhys')).toEqual([ActionType.PlaceBid, ActionType.PassBid])
    })

    it('goes clockwise from the opener and makes a pass final', () => {
        const table = new Table(4)
        table.play('dana', { type: ActionType.PlaceBid, amount: 0 })
        table.play('rhys', { type: ActionType.PassBid })
        table.play('ann', { type: ActionType.PlaceBid, amount: 1 })
        table.play('tovah', { type: ActionType.PlaceBid, amount: 2 })
        expect(table.state.activePlayerIds).toEqual(['dana'])
        table.play('dana', { type: ActionType.PlaceBid, amount: 3 })
        expect(table.state.activePlayerIds).toEqual(['ann'])
        expect(() => table.play('rhys', { type: ActionType.PlaceBid, amount: 4 })).toThrow()
    })

    it('takes only whole-dollar bids above the high bid and within the bidder’s cash', () => {
        const table = new Table(4)
        table.play('dana', { type: ActionType.PlaceBid, amount: 5 })
        expect(() => table.play('rhys', { type: ActionType.PlaceBid, amount: 5 })).toThrow()
        expect(() => table.play('rhys', { type: ActionType.PlaceBid, amount: 6.5 })).toThrow()
        expect(() => table.play('rhys', { type: ActionType.PlaceBid, amount: 26 })).toThrow()
        table.play('rhys', { type: ActionType.PlaceBid, amount: 25 })
        expect(table.hydrated.railroad(RailroadId.SP)).toMatchObject({
            presidentId: 'rhys',
            treasury: 25
        })
    })

    it('passes out a player who cannot afford the next bid, recording who dropped out', () => {
        const table = new Table(4)
        table.setUp((state) => {
            playerData(state, 'ann').cash = 5
        })
        table.play('dana', { type: ActionType.PlaceBid, amount: 0 })
        const [placed] = table.play('rhys', { type: ActionType.PlaceBid, amount: 5 })
        expect(placed).toMatchObject({ metadata: { withdrawnPlayerIds: ['ann'] } })
        expect(table.state.activePlayerIds).toEqual(['tovah'])
    })

    it('awards the share once one bidder is left, the last bid winning', () => {
        const table = new Table(3)
        table.play('dana', { type: ActionType.PlaceBid, amount: 2 })
        table.play('rhys', { type: ActionType.PassBid })
        table.play('ann', { type: ActionType.PassBid })
        const state = table.hydrated
        expect(state.railroad(RailroadId.SP).presidentId).toBe('dana')
        expect(state.railroad(RailroadId.SP).treasury).toBe(2)
        expect(state.getPlayerState('dana').cash).toBe(31)
    })
})

describe('the Offer Stock example (rules interpretations: presidency)', () => {
    it('lets a buyer outbid the President, who bid all her cash, and become President with two shares to her one', () => {
        const table = new Table(4)
        table.setUp((state) => {
            Object.assign(railroadData(state, RailroadId.MKT), {
                owners: ['tovah', 'rhys'],
                presidentId: 'tovah',
                treasury: 3
            })
            playerData(state, 'tovah').cash = 11
        })
        const state = table.hydrated
        openShareAuction(state, {
            kind: AuctionKind.OfferStock,
            railroadId: RailroadId.MKT,
            openerId: 'tovah'
        })
        bid(state, 'tovah', 11)
        pass(state, 'dana')
        bid(state, 'rhys', 12)
        expect(state.bidding().remainingPlayerIds).toEqual(['rhys', 'ann'])
        pass(state, 'ann')

        const action = award(state)
        expect(action.metadata).toEqual({
            sale: {
                railroadId: RailroadId.MKT,
                kind: AuctionKind.OfferStock,
                buyerId: 'rhys',
                price: 12,
                becamePresident: true,
                formerPresidentId: 'tovah'
            },
            round: 0
        })
        const mkt = state.railroad(RailroadId.MKT)
        expect(mkt.presidentId).toBe('rhys')
        expect(state.sharesHeld(RailroadId.MKT, 'rhys')).toBe(2)
        expect(state.sharesHeld(RailroadId.MKT, 'tovah')).toBe(1)
        expect(mkt.treasury).toBe(15)
        expect(state.getPlayerState('rhys').cash).toBe(13)
        expect(state.getPlayerState('tovah').cash).toBe(11)
        expect(state.auction).toBeUndefined()
    })

    it('keeps the President when the buyer only ties her', () => {
        const table = new Table(4)
        table.setUp((state) => {
            Object.assign(railroadData(state, RailroadId.MKT), {
                owners: ['tovah', 'tovah', 'rhys'],
                presidentId: 'tovah'
            })
        })
        const state = table.hydrated
        openShareAuction(state, {
            kind: AuctionKind.OfferStock,
            railroadId: RailroadId.MKT,
            openerId: 'tovah'
        })
        expect(() => pass(state, 'tovah')).toThrow()
        bid(state, 'tovah', 0)
        bid(state, 'dana', 1)
        bid(state, 'rhys', 2)
        pass(state, 'ann')
        pass(state, 'tovah')
        pass(state, 'dana')
        expect(award(state).metadata?.sale).toMatchObject({
            buyerId: 'rhys',
            becamePresident: false
        })
        expect(state.railroad(RailroadId.MKT).presidentId).toBe('tovah')
    })
})
