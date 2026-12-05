import { describe, expect, it } from 'vitest'
import {
    HydratedTurnManager,
    assertExists,
    latestPlayerUndoTarget,
    playerUndoReach
} from '@tabletop/common'
import { RailroadId } from '../maps/types.js'
import { RAILROAD_ORDER } from '../model/railroads.js'
import { OPENING, firstRound, playInitialAuctions } from '../testing/initialAuctions.js'
import { finishRound, isOperating, placeEveryCube, playPlainly } from '../testing/rounds.js'
import { Table, railroadData } from '../testing/table.js'
import { ActionType } from './actions.js'
import { MachineState } from './states.js'

function turnManager(table: Table): HydratedTurnManager {
    return new HydratedTurnManager(table.state.turnManager)
}

function turnPlayerId(table: Table): string | undefined {
    return turnManager(table).currentTurn()?.playerId
}

// The players whose turns started since the given point in the series, in order.
function turnsSince(table: Table, from: number): string[] {
    return table.state.turnManager.series.slice(from).map((turn) => turn.playerId)
}

function indexOf(table: Table, type: ActionType): number {
    const index = table.actions.findLast((action) => action.type === type)?.index
    assertExists(index, `No ${type} was played`)
    return index
}

describe('the turn flow (rules interpretations: steps in order, a new President carries on, how a sale is agreed)', () => {
    it('walks one round through every state, the turn always with the player whose turn it is', () => {
        const table = firstRound()
        table.setUp((state) => {
            railroadData(state, RailroadId.SP).owners = ['tovah', 'dana']
        })
        const operationsFrom = table.state.turnManager.series.length - 1
        expect(turnPlayerId(table)).toBe('tovah')

        // Offer Stock: the auction runs inside Tovah's turn, and Dana's second share makes her
        // President, so the turn passes to her for the rest of the SP's operation.
        table.play('tovah', { type: ActionType.OfferStock, railroadId: RailroadId.SP })
        table.play('tovah', { type: ActionType.PlaceBid, amount: 0 })
        expect(table.state.activePlayerIds).toEqual(['dana'])
        expect(turnPlayerId(table)).toBe('tovah')
        table.play('dana', { type: ActionType.PlaceBid, amount: 1 })
        table.play('rhys', { type: ActionType.PassBid })
        table.play('ann', { type: ActionType.PassBid })
        table.play('tovah', { type: ActionType.PassBid })
        expect(table.state.railroads[0].presidentId).toBe('dana')
        expect(table.state.machineState).toBe(MachineState.BuildingTrack)
        expect(turnPlayerId(table)).toBe('dana')
        expect(table.state.activePlayerIds).toEqual(['dana'])
        const handOver = indexOf(table, ActionType.AwardShare) + 1
        expect(table.state.turnManager.series.slice(-2)).toEqual([
            expect.objectContaining({ playerId: 'tovah', end: handOver }),
            { type: 'turn', playerId: 'dana', start: handOver }
        ])

        // Build/Buy: the seller answers out of Dana's turn.
        const [linkId] = table.hydrated.buildableLinks(RailroadId.SP)
        table.play('dana', { type: ActionType.BuildTrack, railroadId: RailroadId.SP, linkId })
        expect(table.hydrated.buyableLinks(RailroadId.SP)).toContain('galveston~houston')
        table.play('dana', {
            type: ActionType.OfferPurchase,
            railroadId: RailroadId.SP,
            linkId: 'galveston~houston',
            price: 2
        })
        expect(table.state.machineState).toBe(MachineState.SaleNegotiation)
        expect(table.state.activePlayerIds).toEqual(['rhys'])
        expect(turnPlayerId(table)).toBe('dana')
        expect(table.validActions('rhys')).toEqual([
            ActionType.AcceptOffer,
            ActionType.DeclineOffer,
            ActionType.CounterOffer
        ])
        table.play('rhys', { type: ActionType.CounterOffer, price: 3 })
        expect(table.state.activePlayerIds).toEqual(['dana'])
        table.play('dana', { type: ActionType.AcceptOffer })
        expect(table.state.machineState).toBe(MachineState.BuildingTrack)
        expect(table.state.activePlayerIds).toEqual(['dana'])
        expect(turnPlayerId(table)).toBe('dana')

        // Pay Dividends, then Dana operates the T&P in a turn of its own.
        table.play('dana', { type: ActionType.FinishTrack, railroadId: RailroadId.SP })
        table.play('dana', {
            type: ActionType.PayDividends,
            railroadId: RailroadId.SP,
            perShare: 1
        })
        expect(table.state.operation?.railroadId).toBe(RailroadId.TP)
        expect(turnsSince(table, operationsFrom)).toEqual(['tovah', 'dana', 'dana'])
        expect(table.state.turnManager.series.at(-2)?.end).toBe(table.state.actionCount)

        // The other railroads plainly; the Bull Market card goes to Ann, the poorest.
        playPlainly(table, (state) => state.machineState === MachineState.BullMarketOffer)
        expect(turnsSince(table, operationsFrom)).toEqual([
            'tovah',
            'dana',
            'dana',
            'rhys',
            'ann',
            'tovah',
            'rhys',
            'ann'
        ])
        expect(table.state.bullMarketHolderId).toBe('ann')
        table.setUp((state) => placeEveryCube(state, RailroadId.MKT))

        // Ann offers an MP share; the bids go once around inside her turn.
        table.play('ann', { type: ActionType.OfferBullShare, railroadId: RailroadId.MP })
        expect(table.state.activePlayerIds).toEqual(['tovah'])
        expect(turnPlayerId(table)).toBe('ann')
        table.play('tovah', { type: ActionType.PlaceBid, amount: 1 })
        table.play('dana', { type: ActionType.PassBid })
        table.play('rhys', { type: ActionType.PlaceBid, amount: 2 })
        table.play('ann', { type: ActionType.PassBid })
        expect(table.hydrated.sharesHeld(RailroadId.MP, 'rhys')).toBe(2)
        expect(table.state.machineState).toBe(MachineState.BullMarketOffer)
        expect(turnPlayerId(table)).toBe('tovah')

        // The rest pass; the MKT now has every cube on the board, so the game ends.
        finishRound(table)
        expect(turnsSince(table, operationsFrom).slice(-4)).toEqual([
            'ann',
            'tovah',
            'dana',
            'rhys'
        ])
        expect(turnPlayerId(table)).toBeUndefined()
        expect(table.state.machineState).toBe(MachineState.EndOfGame)
        expect([...table.visited].toSorted()).toEqual(Object.values(MachineState).toSorted())
    })

    it('gives each initial auction to its opener’s turn and each free link to the new President’s', () => {
        const table = new Table(4)
        expect(turnPlayerId(table)).toBe('dana')
        expect(table.state.activePlayerIds).toEqual(['dana'])
        playInitialAuctions(table, OPENING)
        expect(turnsSince(table, 0)).toEqual([
            'dana',
            'tovah',
            'tovah',
            'dana',
            'dana',
            'rhys',
            'rhys',
            'ann',
            'ann',
            'tovah',
            'tovah',
            'rhys',
            'tovah'
        ])
        const series = table.state.turnManager.series
        expect(series.slice(0, -1).every((turn) => turn.end !== undefined)).toBe(true)
        expect(series.at(-1)).toEqual({
            type: 'turn',
            playerId: 'tovah',
            start: table.state.actionCount
        })
        expect(table.state.roundManager.series).toEqual([
            { type: 'round', number: 1, start: table.state.actionCount }
        ])
    })

    it('gives each railroad’s operation to its President in Railroad Order, one turn each, so a President of two railroads operates each in turn', () => {
        const table = firstRound()
        const from = table.state.turnManager.series.length - 1
        const presidents = RAILROAD_ORDER.map((railroadId) =>
            table.hydrated.presidentId(railroadId)
        )
        expect(presidents).toEqual(['tovah', 'dana', 'rhys', 'ann', 'tovah', 'rhys'])
        for (const railroadId of RAILROAD_ORDER) {
            playPlainly(table, isOperating(railroadId, MachineState.OfferingStock))
            expect(turnPlayerId(table)).toBe(table.hydrated.presidentId(railroadId))
            expect(table.state.activePlayerIds).toEqual([table.hydrated.presidentId(railroadId)])
        }
        playPlainly(table, (state) => state.machineState === MachineState.BullMarketOffer)
        expect(turnsSince(table, from)).toEqual([...presidents, 'ann'])
    })

    it('gives each Bull Market offer its own turn clockwise from the holder, and none once every share is held', () => {
        const table = firstRound()
        table.setUp((state) => {
            for (const railroad of state.railroads) {
                const presidentId = railroad.presidentId
                assertExists(presidentId, 'Every railroad has a President')
                railroad.owners = Array.from({ length: 5 }, () => presidentId)
            }
            railroadData(state, RailroadId.MP).owners = ['rhys', 'rhys', 'rhys', 'rhys']
        })
        playPlainly(table, (state) => state.machineState === MachineState.BullMarketOffer)
        const from = table.state.turnManager.series.length - 1
        expect(turnPlayerId(table)).toBe('ann')
        table.play('ann', { type: ActionType.OfferBullShare, railroadId: RailroadId.MP })
        table.play('tovah', { type: ActionType.PlaceBid, amount: 1 })
        table.play('dana', { type: ActionType.PassBid })
        table.play('rhys', { type: ActionType.PassBid })
        const processed = table.play('ann', { type: ActionType.PassBid })
        expect(processed.map((action) => action.type)).toEqual([
            ActionType.PassBid,
            ActionType.AwardShare,
            ActionType.EndRound,
            ActionType.EndGame
        ])
        expect(turnsSince(table, from)).toEqual(['ann'])
        expect(turnPlayerId(table)).toBeUndefined()
    })
})

describe('undo barriers', () => {
    it('lets a player undo their own steps freely within their turn', () => {
        const table = firstRound()
        table.play('tovah', { type: ActionType.SkipStep, railroadId: RailroadId.SP })
        const [first] = table.hydrated.buildableLinks(RailroadId.SP)
        table.play('tovah', {
            type: ActionType.BuildTrack,
            railroadId: RailroadId.SP,
            linkId: first
        })
        const [second] = table.hydrated.buildableLinks(RailroadId.SP)
        table.play('tovah', {
            type: ActionType.BuildTrack,
            railroadId: RailroadId.SP,
            linkId: second
        })
        expect(latestPlayerUndoTarget(table.actions, 'tovah')?.type).toBe(ActionType.BuildTrack)
        expect(playerUndoReach(table.actions, 'tovah')).toBe(indexOf(table, ActionType.SkipStep))
    })

    it('makes every auction bid a barrier: a bidder cannot undo once the next bidder has acted', () => {
        const table = firstRound()
        table.play('tovah', { type: ActionType.OfferStock, railroadId: RailroadId.SP })
        table.play('tovah', { type: ActionType.PlaceBid, amount: 0 })
        expect(latestPlayerUndoTarget(table.actions, 'tovah')?.type).toBe(ActionType.PlaceBid)
        table.play('dana', { type: ActionType.PlaceBid, amount: 1 })
        expect(latestPlayerUndoTarget(table.actions, 'tovah')).toBeUndefined()
        expect(latestPlayerUndoTarget(table.actions, 'dana')?.type).toBe(ActionType.PlaceBid)
        table.play('rhys', { type: ActionType.PassBid })
        expect(latestPlayerUndoTarget(table.actions, 'dana')).toBeUndefined()
    })

    it('makes a sale offer to another player a barrier once the seller answers', () => {
        const table = firstRound()
        table.play('tovah', { type: ActionType.SkipStep, railroadId: RailroadId.SP })
        table.play('tovah', {
            type: ActionType.OfferPurchase,
            railroadId: RailroadId.SP,
            linkId: 'galveston~houston',
            price: 1
        })
        expect(latestPlayerUndoTarget(table.actions, 'tovah')?.type).toBe(ActionType.OfferPurchase)
        table.play('rhys', { type: ActionType.DeclineOffer })
        expect(latestPlayerUndoTarget(table.actions, 'tovah')).toBeUndefined()
        expect(table.state.activePlayerIds).toEqual(['tovah'])
        expect(turnPlayerId(table)).toBe('tovah')
    })
})
