import { describe, expect, it } from 'vitest'
import { TerminalStateHandler, assertExists, latestPlayerUndoTarget } from '@tabletop/common'
import { ALBUQUERQUE, GALVESTON } from '../components/map.js'
import { RailroadId } from '../components/railroads.js'
import { Decision } from '../components/rules.js'
import { isAwardShare } from '../actions/awardShare.js'
import { isGoWest } from '../actions/goWest.js'
import { isOpenTexasPacific } from '../actions/openTexasPacific.js'
import { isPayGeneralDividends } from '../actions/payGeneralDividends.js'
import { ShareAuctionKind } from '../model/gameState.js'
import { minimumBid } from '../model/shareAuction.js'
import { Table, engine, holdings, openedTable } from '../testing/table.js'
import { ActionType } from './actions.js'
import { TexasPacificStateHandlers } from './stateHandlers.js'
import { MachineState } from './states.js'

const EAST_OF_ALBUQUERQUE = 'c01r01'
const RANCH = 'c09r05'
const OTHER_RANCHES = ['c01r02', 'c01r03', 'c02r05', 'c03r01', 'c03r02']

function validActions(table: Table, playerId: string): string[] {
    return engine.getValidActionTypesForPlayer(table.game, table.state, playerId)
}

function everyoneElse(table: Table, playerId: string): string[] {
    return table.state.players.map((player) => player.playerId).filter((id) => id !== playerId)
}

function passAll(table: Table) {
    while (table.state.machineState === MachineState.ShareBidding) table.pass()
}

// The turn player takes a Decision that does nothing but move its marker; returns who it was.
function doNothing(table: Table, decision: Decision.Ranch | Decision.Track): string {
    const player = table.active
    table.act(player, {
        type: decision === Decision.Ranch ? ActionType.ChooseRanch : ActionType.ChooseTrack
    })
    return player
}

// The turn player opens a Stock auction at the minimum and everyone else passes.
function buyStock(table: Table, railroadId: RailroadId): string {
    const player = table.active
    const amount = minimumBid(table.hydrated, railroadId)
    table.act(player, { type: ActionType.ChooseStock, railroadId, amount })
    passAll(table)
    return player
}

describe('the Decision tracks (Turn; rulings: Decision track lengths)', () => {
    it('take 3 Stock, 4 Ranch and 5 Track Decisions to reach End', () => {
        const table = openedTable()
        for (let move = 1; move <= 3; move++) {
            expect(validActions(table, table.active)).toContain(ActionType.ChooseStock)
            buyStock(table, RailroadId.KATY)
            expect(table.state.decisions[Decision.Stock]).toBe(move)
        }
        expect(validActions(table, table.active)).not.toContain(ActionType.ChooseStock)
        for (let move = 1; move <= 3; move++) {
            doNothing(table, Decision.Ranch)
            expect(table.state.decisions[Decision.Ranch]).toBe(move)
            expect(validActions(table, table.active)).toContain(ActionType.ChooseRanch)
        }
        doNothing(table, Decision.Ranch)
        expect(table.processed.filter(isPayGeneralDividends)).toHaveLength(1)
        expect(table.hydrated.round()).toBe(2)

        for (let move = 1; move <= 4; move++) {
            doNothing(table, Decision.Track)
            expect(table.state.decisions[Decision.Track]).toBe(move)
            expect(validActions(table, table.active)).toContain(ActionType.ChooseTrack)
        }
        doNothing(table, Decision.Track)
        expect(table.state.decisions[Decision.Track]).toBe(5)
        expect(validActions(table, table.active)).not.toContain(ActionType.ChooseTrack)
        expect(table.processed.filter(isPayGeneralDividends)).toHaveLength(1)
    })
})

describe('the machine states (Turn)', () => {
    it('have a handler each', () => {
        for (const machineState of Object.values(MachineState)) {
            expect(TexasPacificStateHandlers[machineState]).not.toBeInstanceOf(TerminalStateHandler)
        }
    })

    it('offer bids and passes only to the bidder whose turn it is', () => {
        const table = new Table(4)
        const bidder = table.active
        expect(validActions(table, bidder)).toEqual([ActionType.PlaceBid, ActionType.PassBid])
        for (const playerId of everyoneElse(table, bidder)) {
            expect(validActions(table, playerId)).toEqual([])
        }
    })

    it('offer the turn player every Decision it can take, and nobody else anything', () => {
        const table = openedTable()
        const player = table.active
        expect(validActions(table, player)).toEqual([
            ActionType.ChooseStock,
            ActionType.ChooseRanch,
            ActionType.ChooseTrack
        ])
        for (const playerId of everyoneElse(table, player)) {
            expect(validActions(table, playerId)).toEqual([])
        }
        table.edit((state) => {
            state.decisions[Decision.Stock] = 3
        })
        expect(validActions(table, player)).toEqual([
            ActionType.ChooseRanch,
            ActionType.ChooseTrack
        ])
    })

    it('offer the player building track a build, Go West once open, and the end of the decision', () => {
        const table = openedTable()
        const player = table.active
        table.edit((state) => {
            const ghh = state.railroad(RailroadId.GHH)
            ghh.track = [GALVESTON, EAST_OF_ALBUQUERQUE]
            ghh.treasury = 20
        })
        table.act(player, { type: ActionType.ChooseTrack, railroadId: RailroadId.GHH })
        expect(validActions(table, player)).toEqual([ActionType.BuildTrack, ActionType.EndTrack])
        table.act(player, { type: ActionType.BuildTrack, hexId: ALBUQUERQUE })
        expect(validActions(table, player)).toEqual([
            ActionType.BuildTrack,
            ActionType.GoWest,
            ActionType.EndTrack
        ])
        for (const playerId of everyoneElse(table, player)) {
            expect(validActions(table, playerId)).toEqual([])
        }
    })

    it('offer nobody anything while the events resolve, or once the game is over', () => {
        for (const machineState of [MachineState.ResolvingEvents, MachineState.EndOfGame]) {
            const table = openedTable()
            table.edit((state) => {
                state.machineState = machineState
                state.activePlayerIds = []
            })
            for (const player of table.state.players) {
                expect(validActions(table, player.playerId)).toEqual([])
            }
        }
    })
})

describe('the last turn (Turn)', () => {
    it('ends with the game, leaving nobody active and no turn in progress', () => {
        const table = openedTable()
        const player = table.active
        table.edit((state) => {
            state.rounds.series = Array.from({ length: 7 }, (_, index) => ({
                type: 'round',
                number: index + 1,
                start: 0,
                end: 1
            }))
            state.rounds.startRound(1)
            state.decisions[Decision.Stock] = 3
            state.decisions[Decision.Ranch] = 3
        })
        doNothing(table, Decision.Ranch)
        expect(table.state.machineState).toBe(MachineState.EndOfGame)
        expect(table.state.activePlayerIds).toEqual([])
        expect(table.hydrated.turnManager.currentTurn()).toBeUndefined()
        expect(table.state.turnManager.series.at(-1)).toMatchObject({ playerId: player })
    })
})

describe('a scripted game (Turn)', () => {
    it('plays an initial auction, every Decision, the T&P opening, Go West and two General Dividends, turns going clockwise', () => {
        const table = new Table(4)
        const [dana, rhys, ann, tovah] = [0, 1, 2, 3].map((index) => table.seat(index))
        table.playInitialAuctions({
            [RailroadId.GHH]: [dana, 3],
            [RailroadId.KATY]: [rhys, 4],
            [RailroadId.MP]: [ann, 5],
            [RailroadId.SP]: [tovah, 6]
        })
        expect(table.processed.filter(isAwardShare)).toHaveLength(4)
        // The GH&H one hex short of Albuquerque, the SP at a ranch, five Ranch markers taken.
        table.edit((state) => {
            const ghh = state.railroad(RailroadId.GHH)
            ghh.track = [GALVESTON, EAST_OF_ALBUQUERQUE]
            ghh.treasury = 20
            state.railroad(RailroadId.SP).track.push(RANCH)
            state.ranchesOnMap = state.ranchesOnMap.filter(
                (hexId) => !OTHER_RANCHES.includes(hexId)
            )
        })
        const turns: string[] = []

        // Track and Go West.
        turns.push(table.active)
        table.act(dana, { type: ActionType.ChooseTrack, railroadId: RailroadId.GHH })
        table.act(dana, { type: ActionType.BuildTrack, hexId: ALBUQUERQUE })
        table.act(dana, { type: ActionType.GoWest })
        expect(table.lastAction()).toMatchObject({ type: ActionType.GoWest })
        expect(table.hydrated.railroad(RailroadId.GHH).wentWest).toBe(true)

        // Stock.
        turns.push(buyStock(table, RailroadId.KATY))
        expect(table.hydrated.railroad(RailroadId.KATY).shares).toEqual(holdings(rhys, rhys))

        // Ranch: the 6th marker opens the T&P, whose auction the turn player opens.
        turns.push(table.active)
        table.act(ann, { type: ActionType.ChooseRanch, hexId: RANCH })
        expect(table.state.shareAuction).toMatchObject({
            kind: ShareAuctionKind.Opening,
            railroadId: RailroadId.TP,
            bidding: { auctioneerId: ann }
        })
        table.bid(2)
        passAll(table)
        expect(table.hydrated.railroad(RailroadId.TP).shares).toEqual(holdings(ann))

        // Ranch three more times and Stock twice more: General Dividends.
        turns.push(doNothing(table, Decision.Ranch))
        turns.push(doNothing(table, Decision.Ranch))
        turns.push(doNothing(table, Decision.Ranch))
        turns.push(buyStock(table, RailroadId.MP))
        expect(table.processed.filter(isPayGeneralDividends)).toHaveLength(0)
        turns.push(buyStock(table, RailroadId.SP))
        expect(table.processed.filter(isPayGeneralDividends)).toHaveLength(1)

        // The second round: Ranch four times and Track five times: General Dividends again.
        for (let turn = 0; turn < 4; turn++) turns.push(doNothing(table, Decision.Ranch))
        for (let turn = 0; turn < 5; turn++) turns.push(doNothing(table, Decision.Track))

        expect(turns).toEqual([
            ...[dana, rhys, ann, tovah, dana, rhys, ann, tovah],
            ...[dana, rhys, ann, tovah, dana, rhys, ann, tovah, dana]
        ])
        const systemOrder = table.processed
            .filter(
                (action) =>
                    isGoWest(action) || isOpenTexasPacific(action) || isPayGeneralDividends(action)
            )
            .map((action) => action.type)
        expect(systemOrder).toEqual([
            ActionType.GoWest,
            ActionType.OpenTexasPacific,
            ActionType.PayGeneralDividends,
            ActionType.PayGeneralDividends
        ])
        const dividends = table.processed.filter(isPayGeneralDividends)
        expect(dividends.map((action) => action.metadata?.round)).toEqual([1, 2])
        for (const action of dividends) {
            expect(action.metadata?.payouts).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({ playerId: dana, railroadId: RailroadId.GHH }),
                    expect.objectContaining({ playerId: ann, railroadId: RailroadId.TP })
                ])
            )
        }
        expect(table.state.machineState).toBe(MachineState.ChoosingDecision)
        expect(table.active).toBe(rhys)
        expect(table.hydrated.round()).toBe(3)
        expect(table.state.result).toBeUndefined()
    })
})

describe('the auctions in the turn (Turn)', () => {
    // Everyone but the GH&H's first bidder can afford the GH&H's $3 but not the Katy's $4.
    function onlyTheOpenerCanBidOnTheKaty(): { table: Table; opener: string } {
        const table = new Table(4)
        const opener = table.active
        table.edit((state) => {
            for (const playerId of everyoneElse(table, opener)) {
                state.getPlayerState(playerId).cash = 3
            }
        })
        table.bid(3)
        expect(table.state.shareAuction).toMatchObject({
            railroadId: RailroadId.KATY,
            bidding: { auctioneerId: opener }
        })
        expect(table.hydrated.bidding().remainingPlayerIds).toEqual([opener])
        expect(table.active).toBe(opener)
        return { table, opener }
    }

    it('let the opener of an Initial auction everyone else is passed out of take the certificate free by passing (rulings: the free certificate)', () => {
        const { table, opener } = onlyTheOpenerCanBidOnTheKaty()
        table.pass()
        const sale = table.processed.filter(isAwardShare).at(1)?.metadata?.sale
        expect(sale).toMatchObject({ railroadId: RailroadId.KATY, buyerId: opener, price: 0 })
        expect(table.hydrated.railroad(RailroadId.KATY).treasury).toBe(0)
    })

    it('let that opener bid against nobody instead, buying at the bid', () => {
        const { table, opener } = onlyTheOpenerCanBidOnTheKaty()
        table.bid(4)
        const sale = table.processed.filter(isAwardShare).at(1)?.metadata?.sale
        expect(sale).toMatchObject({ railroadId: RailroadId.KATY, buyerId: opener, price: 4 })
        expect(table.hydrated.railroad(RailroadId.KATY).treasury).toBe(4)
    })

    it('let the opener of the T&P auction everyone else is passed out of take the certificate free by passing (rulings: the free certificate)', () => {
        const table = openedTable()
        const player = table.active
        table.edit((state) => {
            state.railroad(RailroadId.GHH).track.push(RANCH)
            state.ranchesOnMap = state.ranchesOnMap.filter(
                (hexId) => !OTHER_RANCHES.includes(hexId)
            )
            for (const playerId of everyoneElse(table, player)) {
                state.getPlayerState(playerId).cash = 1
            }
        })
        table.act(player, { type: ActionType.ChooseRanch, hexId: RANCH })
        expect(table.hydrated.bidding().remainingPlayerIds).toEqual([player])
        expect(table.active).toBe(player)
        table.pass()
        expect(table.hydrated.railroad(RailroadId.TP).shares).toEqual(holdings(player))
        expect(table.active).toBe(table.seat(1))
    })
})

describe('undo in the turn (Turn)', () => {
    it('lets the turn player undo a Decision and the General Dividends it brought, until the next player acts', () => {
        const table = openedTable()
        const player = table.active
        table.edit((state) => {
            state.decisions[Decision.Stock] = 3
            state.decisions[Decision.Ranch] = 3
        })
        const before = table.state
        table.act(player, { type: ActionType.ChooseRanch })
        expect(table.lastAction().type).toBe(ActionType.PayGeneralDividends)
        const undoable = latestPlayerUndoTarget(table.processed, player)
        expect(undoable).toMatchObject({ type: ActionType.ChooseRanch, playerId: player })
        assertExists(undoable, 'The Decision can be undone')
        const undone = table.processed
            .slice(table.processed.indexOf(undoable))
            .reverse()
            .reduce((state, action) => engine.undoProcessedAction({ action, state }), table.state)
        expect(undone).toEqual(before)
        doNothing(table, Decision.Track)
        expect(latestPlayerUndoTarget(table.processed, player)).toBeUndefined()
    })

    it('makes each bid a barrier for the bidders before it', () => {
        const table = new Table(4)
        const first = table.active
        table.bid(5)
        const second = table.active
        expect(latestPlayerUndoTarget(table.processed, first)).toMatchObject({
            type: ActionType.PlaceBid
        })
        table.bid(6)
        expect(latestPlayerUndoTarget(table.processed, first)).toBeUndefined()
        expect(latestPlayerUndoTarget(table.processed, second)).toMatchObject({
            type: ActionType.PlaceBid,
            amount: 6
        })
    })
})
