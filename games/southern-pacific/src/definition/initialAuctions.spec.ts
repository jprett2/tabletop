import { describe, expect, it } from 'vitest'
import { ActionSource } from '@tabletop/common'
import { RailroadId } from '../maps/types.js'
import { AuctionKind } from '../model/auction.js'
import { RAILROAD_ORDER } from '../model/railroads.js'
import { playInitialAuctions, type InitialSale } from '../testing/initialAuctions.js'
import { Table } from '../testing/table.js'
import { ActionType } from './actions.js'
import { MachineState } from './states.js'

const SP_EXAMPLE: InitialSale = {
    railroadId: RailroadId.SP,
    winnerId: 'tovah',
    price: 16,
    linkId: 'beaumont~houston'
}

const LATER_SALES: readonly InitialSale[] = [
    { railroadId: RailroadId.TP, winnerId: 'dana', price: 10, linkId: 'marshall~tyler' },
    { railroadId: RailroadId.MP, winnerId: 'rhys', price: 8, linkId: 'paris~texarkana' },
    { railroadId: RailroadId.MKT, winnerId: 'ann', price: 20, linkId: 'mcalester~oklahoma-city' },
    { railroadId: RailroadId.SLSF, winnerId: 'tovah', price: 3, linkId: 'fort-smith~tulsa' },
    { railroadId: RailroadId.GHH, winnerId: 'rhys', price: 2, linkId: 'galveston~houston' }
]

function unchanged(railroadId: RailroadId, income = 3) {
    return { railroadId, before: income, after: income }
}

describe('the free first link (rules interpretations: the free first link)', () => {
    it('builds the SP’s Beaumont–Houston at no cost and with one cube, its income going from $3 to $6 (initial auction example)', () => {
        const table = new Table(4)
        playInitialAuctions(table, [{ ...SP_EXAMPLE, linkId: undefined }])
        expect(table.state.machineState).toBe(MachineState.FreeBuild)
        expect(table.state.activePlayerIds).toEqual(['tovah'])
        expect(table.validActions('tovah')).toEqual([ActionType.BuildTrack])

        const [build] = table.play('tovah', {
            type: ActionType.BuildTrack,
            railroadId: RailroadId.SP,
            linkId: 'beaumont~houston'
        })
        expect(build).toMatchObject({
            metadata: {
                cost: 0,
                incomes: [
                    { railroadId: RailroadId.SP, before: 3, after: 6 },
                    ...RAILROAD_ORDER.slice(1).map((railroadId) => unchanged(railroadId))
                ],
                round: 0
            }
        })
        const state = table.hydrated
        expect(state.links).toEqual([{ linkId: 'beaumont~houston', railroadId: RailroadId.SP }])
        expect(state.railroad(RailroadId.SP).treasury).toBe(16)
        expect(state.cubesLeft(RailroadId.SP)).toBe(14)
        expect(state.income(RailroadId.SP)).toBe(6)
    })

    it('must leave the home city and is built by the new President only', () => {
        const table = new Table(4)
        playInitialAuctions(table, [{ ...SP_EXAMPLE, linkId: undefined }])
        expect(() =>
            table.play('tovah', {
                type: ActionType.BuildTrack,
                railroadId: RailroadId.SP,
                linkId: 'cleveland~houston'
            })
        ).toThrow()
        expect(() =>
            table.play('dana', {
                type: ActionType.BuildTrack,
                railroadId: RailroadId.SP,
                linkId: 'beaumont~houston'
            })
        ).toThrow()
        expect(() =>
            table.play('tovah', {
                type: ActionType.BuildTrack,
                railroadId: RailroadId.TP,
                linkId: 'marshall~tyler'
            })
        ).toThrow()
    })

    it('records every railroad’s income before and after: the GH&H’s Galveston–Houston lowers the SP’s', () => {
        const table = new Table(4)
        playInitialAuctions(table, [SP_EXAMPLE, ...LATER_SALES.slice(0, 4)])
        playInitialAuctions(table, [{ ...LATER_SALES[4], linkId: undefined }])
        const [build] = table.play('rhys', {
            type: ActionType.BuildTrack,
            railroadId: RailroadId.GHH,
            linkId: 'galveston~houston'
        })
        expect(build).toMatchObject({
            metadata: {
                cost: 0,
                incomes: [
                    { railroadId: RailroadId.SP, before: 6, after: 5 },
                    unchanged(RailroadId.TP, 6),
                    unchanged(RailroadId.MP, 6),
                    unchanged(RailroadId.MKT, 6),
                    unchanged(RailroadId.SLSF, 6),
                    { railroadId: RailroadId.GHH, before: 3, after: 5 }
                ]
            }
        })
    })

    it('is built without asking when only one home link is free', () => {
        const table = new Table(4)
        playInitialAuctions(table, [
            { ...SP_EXAMPLE, linkId: 'beaumont~galveston' },
            ...LATER_SALES.slice(0, 4)
        ])
        playInitialAuctions(table, [{ ...LATER_SALES[4], linkId: undefined }])
        const last = table.actions.at(-1)
        expect(last).toMatchObject({
            type: ActionType.BuildTrack,
            source: ActionSource.System,
            playerId: 'rhys',
            railroadId: RailroadId.GHH,
            linkId: 'galveston~houston'
        })
        expect(table.hydrated.linkOwner('galveston~houston')).toBe(RailroadId.GHH)
    })

    it('is skipped when every home link is taken', () => {
        const table = new Table(4)
        table.setUp((state) => {
            state.links = [
                { linkId: 'beaumont~galveston', railroadId: RailroadId.SP },
                { linkId: 'galveston~houston', railroadId: RailroadId.SP }
            ]
        })
        playInitialAuctions(table, [
            { ...SP_EXAMPLE, linkId: 'beaumont~houston' },
            ...LATER_SALES.slice(0, 4)
        ])
        playInitialAuctions(table, [{ ...LATER_SALES[4], linkId: undefined }])
        expect(table.state.machineState).toBe(MachineState.OfferingStock)
        expect(table.hydrated.railroad(RailroadId.GHH).presidentId).toBe('rhys')
    })
})

describe('the initial auctions', () => {
    it('open in Railroad Order, each by the President of the railroad just auctioned', () => {
        const table = new Table(4)
        const openers: { railroadId: RailroadId; openerId?: string }[] = []
        for (const sale of [SP_EXAMPLE, ...LATER_SALES]) {
            const auction = table.state.auction
            expect(auction?.kind).toBe(AuctionKind.InitialAuction)
            openers.push({
                railroadId: sale.railroadId,
                openerId: auction?.bidding.auctioneerId
            })
            playInitialAuctions(table, [sale])
        }
        expect(openers).toEqual([
            { railroadId: RailroadId.SP, openerId: 'dana' },
            { railroadId: RailroadId.TP, openerId: 'tovah' },
            { railroadId: RailroadId.MP, openerId: 'dana' },
            { railroadId: RailroadId.MKT, openerId: 'rhys' },
            { railroadId: RailroadId.SLSF, openerId: 'ann' },
            { railroadId: RailroadId.GHH, openerId: 'tovah' }
        ])
    })

    it('give way to the first round after the GH&H’s free link: the SP operates first', () => {
        const table = new Table(4)
        playInitialAuctions(table, [SP_EXAMPLE, ...LATER_SALES])
        const state = table.hydrated
        expect(state.machineState).toBe(MachineState.OfferingStock)
        expect(state.roundNumber()).toBe(1)
        expect(state.operation).toEqual({ railroadId: RailroadId.SP, built: 0, bought: 0 })
        expect(state.auction).toBeUndefined()
        expect(RAILROAD_ORDER.map((railroadId) => state.railroad(railroadId).presidentId)).toEqual([
            'tovah',
            'dana',
            'rhys',
            'ann',
            'tovah',
            'rhys'
        ])
        expect(state.players.map((player) => player.cash)).toEqual([15, 15, 5, 6])
    })
})
