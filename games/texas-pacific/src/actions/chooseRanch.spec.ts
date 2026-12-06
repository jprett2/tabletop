import { describe, expect, it } from 'vitest'
import { ActionSource, type GameAction } from '@tabletop/common'
import { DALLAS } from '../components/map.js'
import { RailroadId } from '../components/railroads.js'
import { Decision } from '../components/rules.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { TurnEvent, nextTurnEvent } from '../model/events.js'
import { ShareAuctionKind } from '../model/gameState.js'
import { occupants, railroadIncome } from '../model/network.js'
import { holdings, openedTable, type Table } from '../testing/table.js'

const RANCH = 'c09r05'
const OTHER_RANCHES = ['c01r02', 'c01r03', 'c02r05', 'c03r01', 'c03r02']

function chooseRanch(table: Table, hexId?: string) {
    return table.act(table.active, {
        type: ActionType.ChooseRanch,
        ...(hexId ? { hexId } : {})
    })
}

function reachRanch(table: Table, railroadId: RailroadId, hexId = RANCH) {
    table.edit((state) => {
        state.railroad(railroadId).track.push(hexId)
    })
}

// Five Ranch markers already taken, so the next one is the 6th.
function fiveRanchesTaken(table: Table) {
    table.edit((state) => {
        state.ranchesOnMap = state.ranchesOnMap.filter((hexId) => !OTHER_RANCHES.includes(hexId))
    })
}

function passAll(table: Table): GameAction[] {
    const processed: GameAction[] = []
    while (table.state.machineState === MachineState.ShareBidding) processed.push(...table.pass())
    return processed
}

describe('the Ranch Decision (Ranch)', () => {
    it('moves the Ranch marker and gives the player the marker of a ranch where a railroad stands', () => {
        const table = openedTable()
        const player = table.seat(0)
        reachRanch(table, RailroadId.GHH)
        chooseRanch(table, RANCH)
        expect(table.state.decisions[Decision.Ranch]).toBe(1)
        expect(table.lastAction()).toMatchObject({
            type: ActionType.ChooseRanch,
            metadata: { marker: 1, ranchesTaken: 1 }
        })
        expect(table.hydrated.getPlayerState(player).ranches).toBe(1)
        expect(table.state.ranchesOnMap).not.toContain(RANCH)
        expect(table.state.ranchesOnMap).toHaveLength(21)
        expect(table.state.machineState).toBe(MachineState.ChoosingDecision)
        expect(table.active).toBe(table.seat(1))
    })

    it('needs no certificate of the railroad there (rulings: which ranches may be taken)', () => {
        const table = openedTable()
        reachRanch(table, RailroadId.SP)
        chooseRanch(table, RANCH)
        expect(table.hydrated.getPlayerState(table.seat(0)).ranches).toBe(1)
    })

    it('takes a ranch where only a railroad gone West stands (rulings: which ranches may be taken)', () => {
        const table = openedTable()
        reachRanch(table, RailroadId.KATY)
        table.edit((state) => {
            state.railroad(RailroadId.KATY).wentWest = true
        })
        chooseRanch(table, RANCH)
        expect(table.hydrated.getPlayerState(table.seat(0)).ranches).toBe(1)
    })

    it('is refused a ranch hex with no railroad in it', () => {
        const table = openedTable()
        expect(() => chooseRanch(table, RANCH)).toThrow('No railroad has reached that ranch')
    })

    it('is refused a ranch hex whose marker is gone', () => {
        const table = openedTable()
        reachRanch(table, RailroadId.GHH)
        table.edit((state) => {
            state.ranchesOnMap = state.ranchesOnMap.filter((hexId) => hexId !== RANCH)
        })
        expect(() => chooseRanch(table, RANCH)).toThrow('That ranch’s marker is gone')
    })

    it('is refused a hex that is no ranch', () => {
        const table = openedTable()
        expect(() => chooseRanch(table, DALLAS)).toThrow('That hex is no ranch')
    })

    it('is refused once its marker is in End', () => {
        const table = openedTable()
        reachRanch(table, RailroadId.GHH)
        table.edit((state) => {
            state.decisions[Decision.Ranch] = 4
        })
        expect(() => chooseRanch(table, RANCH)).toThrow('The Ranch marker is in End')
    })

    it('may be taken with no ranch, only moving the marker (rulings: doing nothing)', () => {
        const table = openedTable()
        chooseRanch(table)
        expect(table.state.decisions[Decision.Ranch]).toBe(1)
        expect(table.state.ranchesOnMap).toHaveLength(22)
        expect(table.active).toBe(table.seat(1))
    })
})

describe('the T&P opening (The T&P opens)', () => {
    it('follows the 6th Ranch marker at once: a cube in Dallas, income $2, and the turn player opens its auction at $2', () => {
        const table = openedTable()
        const player = table.seat(0)
        reachRanch(table, RailroadId.GHH)
        fiveRanchesTaken(table)
        chooseRanch(table, RANCH)
        expect(table.lastAction()).toMatchObject({
            type: ActionType.OpenTexasPacific,
            source: ActionSource.System,
            metadata: { income: 2, openerId: player, minimumBid: 2, withdrawnPlayerIds: [] }
        })
        const state = table.hydrated
        expect(state.isOpen(RailroadId.TP)).toBe(true)
        expect(state.railroad(RailroadId.TP).track).toEqual([DALLAS])
        expect(railroadIncome(state, RailroadId.TP)).toBe(2)
        expect(state.machineState).toBe(MachineState.ShareBidding)
        expect(state.shareAuction).toMatchObject({
            kind: ShareAuctionKind.Opening,
            railroadId: RailroadId.TP,
            bidding: { auctioneerId: player }
        })
        expect(table.active).toBe(player)
        expect(() => table.bid(1)).toThrow('The bid must be at least $2')
    })

    it('puts the T&P’s cube beside any railroad already in Dallas (rulings: Dallas is open)', () => {
        const table = openedTable()
        reachRanch(table, RailroadId.GHH)
        reachRanch(table, RailroadId.KATY, DALLAS)
        fiveRanchesTaken(table)
        chooseRanch(table, RANCH)
        const state = table.hydrated
        expect(occupants(state, DALLAS)).toEqual([RailroadId.KATY, RailroadId.TP])
        expect(railroadIncome(state, RailroadId.TP)).toBe(2)
    })

    it('gives the certificate to the turn player for nothing when everyone passes (rulings: the free certificate)', () => {
        const table = openedTable()
        const player = table.seat(0)
        reachRanch(table, RailroadId.GHH)
        fiveRanchesTaken(table)
        chooseRanch(table, RANCH)
        passAll(table)
        expect(table.lastAction()).toMatchObject({
            type: ActionType.AwardShare,
            metadata: {
                sale: {
                    railroadId: RailroadId.TP,
                    kind: ShareAuctionKind.Opening,
                    buyerId: player,
                    price: 0
                }
            }
        })
        expect(table.hydrated.railroad(RailroadId.TP).shares).toEqual(holdings(player))
        expect(table.cash(player)).toBe(30 - 3)
    })

    it('puts the price in the T&P’s treasury, then play passes to the turn player’s left (rulings: turn order)', () => {
        const table = openedTable()
        const buyer = table.seat(2)
        reachRanch(table, RailroadId.GHH)
        fiveRanchesTaken(table)
        chooseRanch(table, RANCH)
        table.pass()
        table.pass()
        expect(table.active).toBe(buyer)
        table.bid(5)
        passAll(table)
        const tp = table.hydrated.railroad(RailroadId.TP)
        expect(tp.shares).toEqual(holdings(buyer))
        expect(tp.treasury).toBe(5)
        expect(table.state.machineState).toBe(MachineState.ChoosingDecision)
        expect(table.hydrated.turnPlayerId()).toBe(table.seat(1))
    })

    it('comes before the General Dividends check of the same turn, which still runs after its auction (rulings: event order around the T&P opening)', () => {
        const table = openedTable()
        const player = table.seat(0)
        reachRanch(table, RailroadId.GHH)
        fiveRanchesTaken(table)
        table.edit((state) => {
            state.decisions[Decision.Stock] = 3
            state.decisions[Decision.Ranch] = 3
        })
        chooseRanch(table, RANCH)
        expect(table.state.machineState).toBe(MachineState.ShareBidding)
        expect(table.state.shareAuction?.kind).toBe(ShareAuctionKind.Opening)
        const settled = passAll(table)
        expect(settled.map((action) => action.type).slice(-2)).toEqual([
            ActionType.AwardShare,
            ActionType.PayGeneralDividends
        ])
        expect(table.lastAction()).toMatchObject({
            metadata: {
                round: 1,
                payouts: expect.arrayContaining([
                    { playerId: player, railroadId: RailroadId.TP, shares: 1, amount: 2 }
                ])
            }
        })
        expect(table.state.machineState).toBe(MachineState.ChoosingDecision)
        expect(table.active).toBe(table.seat(1))
    })
})

describe('the events after a turn (Turn)', () => {
    it('put the T&P opening before General Dividends, and open the T&P only once (rulings: event order around the T&P opening)', () => {
        const state = openedTable().hydrated
        state.ranchesOnMap = state.ranchesOnMap.slice(6)
        state.decisions[Decision.Stock] = 3
        state.decisions[Decision.Ranch] = 4
        expect(nextTurnEvent(state)).toBe(TurnEvent.TexasPacificOpening)
        state.railroad(RailroadId.TP).track = [DALLAS]
        expect(nextTurnEvent(state)).toBe(TurnEvent.GeneralDividends)
        state.ranchesOnMap = state.ranchesOnMap.slice(1)
        state.decisions[Decision.Ranch] = 0
        expect(nextTurnEvent(state)).toBeUndefined()
    })
})
