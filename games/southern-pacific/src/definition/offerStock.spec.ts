import { describe, expect, it } from 'vitest'
import { RailroadId } from '../maps/types.js'
import { AuctionKind } from '../model/auction.js'
import { OperationStep } from '../model/operation.js'
import { firstRound } from '../testing/initialAuctions.js'
import { railroadData } from '../testing/table.js'
import { ActionType } from './actions.js'
import { MachineState } from './states.js'

describe('Offer Stock (rules interpretations: one share, once, in order)', () => {
    it('is the first step of an operation, for the operating President alone', () => {
        const table = firstRound()
        expect(table.state.activePlayerIds).toEqual(['tovah'])
        expect(table.validActions('tovah')).toEqual([ActionType.OfferStock, ActionType.SkipStep])
        expect(table.validActions('dana')).toEqual([])
        expect(() =>
            table.play('dana', { type: ActionType.OfferStock, railroadId: RailroadId.SP })
        ).toThrow()
        expect(() =>
            table.play('tovah', { type: ActionType.OfferStock, railroadId: RailroadId.SLSF })
        ).toThrow()
    })

    it('auctions one unsold share, opened by the President, then moves on to Build/Buy', () => {
        const table = firstRound()
        table.play('tovah', { type: ActionType.OfferStock, railroadId: RailroadId.SP })
        const auction = table.state.auction
        expect(auction?.kind).toBe(AuctionKind.OfferStock)
        expect(auction?.railroadId).toBe(RailroadId.SP)
        expect(auction?.bidding.auctioneerId).toBe('tovah')
        expect(table.state.machineState).toBe(MachineState.OfferingStock)
        expect(table.validActions('tovah')).toEqual([ActionType.PlaceBid])

        table.play('tovah', { type: ActionType.PlaceBid, amount: 0 })
        table.play('dana', { type: ActionType.PlaceBid, amount: 1 })
        table.play('rhys', { type: ActionType.PassBid })
        table.play('ann', { type: ActionType.PassBid })
        const processed = table.play('tovah', { type: ActionType.PassBid })
        expect(processed.map((action) => action.type)).toEqual([
            ActionType.PassBid,
            ActionType.AwardShare
        ])
        const state = table.hydrated
        expect(state.railroad(RailroadId.SP)).toMatchObject({
            treasury: 17,
            owners: ['tovah', 'dana'],
            presidentId: 'tovah'
        })
        expect(state.machineState).toBe(MachineState.BuildingTrack)
        expect(state.activePlayerIds).toEqual(['tovah'])
        expect(table.validActions('tovah')).not.toContain(ActionType.OfferStock)
    })

    it('hands the rest of the operation to a new President: the next step’s actor is the new President', () => {
        const table = firstRound()
        table.setUp((state) => {
            railroadData(state, RailroadId.SP).owners = ['tovah', 'dana']
        })
        table.play('tovah', { type: ActionType.OfferStock, railroadId: RailroadId.SP })
        table.play('tovah', { type: ActionType.PlaceBid, amount: 0 })
        table.play('dana', { type: ActionType.PlaceBid, amount: 4 })
        table.play('rhys', { type: ActionType.PassBid })
        table.play('ann', { type: ActionType.PassBid })
        table.play('tovah', { type: ActionType.PassBid })

        const state = table.hydrated
        expect(state.railroad(RailroadId.SP).presidentId).toBe('dana')
        expect(state.machineState).toBe(MachineState.BuildingTrack)
        expect(state.activePlayerIds).toEqual(['dana'])
        expect(table.validActions('tovah')).toEqual([])
        expect(table.validActions('dana')).toContain(ActionType.FinishTrack)
        table.play('dana', { type: ActionType.FinishTrack, railroadId: RailroadId.SP })
        expect(table.state.machineState).toBe(MachineState.PayingDividends)
    })

    it('cannot offer a railroad with no unsold share, so only Skip is left', () => {
        const table = firstRound()
        table.setUp((state) => {
            railroadData(state, RailroadId.SP).owners = ['tovah', 'tovah', 'dana', 'rhys', 'ann']
        })
        expect(table.validActions('tovah')).toEqual([ActionType.SkipStep])
        expect(() =>
            table.play('tovah', { type: ActionType.OfferStock, railroadId: RailroadId.SP })
        ).toThrow()
    })

    it('may be skipped, which offers nothing and moves on to Build/Buy', () => {
        const table = firstRound()
        const [skip] = table.play('tovah', { type: ActionType.SkipStep, railroadId: RailroadId.SP })
        expect(skip).toMatchObject({ metadata: { step: OperationStep.OfferStock, round: 1 } })
        const state = table.hydrated
        expect(state.machineState).toBe(MachineState.BuildingTrack)
        expect(state.railroad(RailroadId.SP).owners).toEqual(['tovah'])
        expect(() =>
            table.play('tovah', { type: ActionType.OfferStock, railroadId: RailroadId.SP })
        ).toThrow()
    })
})
