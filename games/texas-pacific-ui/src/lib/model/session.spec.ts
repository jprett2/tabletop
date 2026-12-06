import { afterEach, describe, expect, it, vi } from 'vitest'
import { assertExists, type GameAction } from '@tabletop/common'
import { GameSession } from '@tabletop/frontend-components'
import {
    ALBUQUERQUE,
    ActionType,
    DECISION_STEPS_TO_END,
    DALLAS,
    Decision,
    HexKind,
    MAP_HEXES,
    MachineState,
    RailroadId,
    addShare,
    buildChoices,
    buildCost,
    dividendPerShare,
    isChooseRanch,
    isChooseTrack,
    minimumBid,
    takeableRanches
} from '@tabletop/texas-pacific'
import {
    act,
    disposeSessions,
    edited,
    hydrated,
    onTheClock,
    openSessionHoldingSaves,
    openSessionOn,
    openedTable,
    played,
    seatId,
    startTable,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import { PickStep } from '$lib/utils/pickStep.js'
import { CardMark, type TexasPacificGameSession } from './session.svelte.js'

afterEach(() => {
    disposeSessions()
    vi.restoreAllMocks()
})

function spyOnApply() {
    return vi.spyOn(GameSession.prototype, 'applyAction').mockResolvedValue()
}

function sent(apply: ReturnType<typeof spyOnApply>): GameAction[] {
    return apply.mock.calls.map(([action]) => action)
}

const DANA = seatId('Dana')

function firstRanchHex(): string {
    const ranch = MAP_HEXES.find((hex) => hex.kind === HexKind.Ranch)
    assertExists(ranch, 'The map has ranches')
    return ranch.id
}

// Opened after the initial auctions: Dana, who bought the GH&H, chooses the first Decision.
async function decisionSession(
    table: PlayedTable = openedTable()
): Promise<TexasPacificGameSession> {
    const session = await openSessionOn(table)
    expect(session.choosingDecision).toBe(true)
    expect(session.myPlayerId).toBe(DANA)
    return session
}

// Dana has chosen Track with the GH&H and builds its first track.
function buildingTable(table: PlayedTable = openedTable()): PlayedTable {
    return act(table, { type: ActionType.ChooseTrack, railroadId: RailroadId.GHH })
}

describe('the initial auctions', () => {
    it('play all four through the session, each bid and pass the session sends', async () => {
        let table = startTable(4)
        const buyers: Partial<Record<RailroadId, string>> = {
            [RailroadId.GHH]: DANA,
            [RailroadId.KATY]: seatId('Rhys'),
            [RailroadId.MP]: seatId('Ann'),
            [RailroadId.SP]: seatId('Tovah')
        }
        for (let step = 0; table.state.machineState === MachineState.ShareBidding; step++) {
            expect(step).toBeLessThan(40)
            const session = await openSessionOn(table)
            const auction = session.auction
            assertExists(auction, 'An initial auction is open')
            expect(session.bidding).toBe(true)
            const apply = spyOnApply()
            const opening = !hydrated(table).bidding().hasBid
            if (opening && buyers[auction.railroadId] === session.myPlayerId) {
                await session.placeBid(auction.smallestBid)
            } else {
                await session.passBid()
            }
            const [action] = sent(apply)
            assertExists(action, 'The session sent the bid or the pass')
            apply.mockRestore()
            table = played(table, action)
            disposeSessions()
        }
        expect(table.state.machineState).toBe(MachineState.ChoosingDecision)
        expect(onTheClock(table)).toBe(DANA)
    })

    it('offer the bidder a range from the smallest bid to their cash', async () => {
        const session = await openSessionOn(startTable(4))
        const auction = session.auction
        assertExists(auction, 'The GH&H auction is open')
        expect(auction.railroadId).toBe(RailroadId.GHH)
        expect(auction.smallestBid).toBe(3)
        expect(session.bidRange).toEqual({ lowest: 3, highest: 30 })
    })
})

describe('the available Decisions', () => {
    it('list Stock, Ranch and Track with their markers and places to End', async () => {
        const session = await decisionSession()
        expect(session.decisions).toEqual([
            { decision: Decision.Stock, marker: 0, end: 3, available: true },
            { decision: Decision.Ranch, marker: 0, end: 4, available: true },
            { decision: Decision.Track, marker: 0, end: 5, available: true }
        ])
    })

    it('leave out a Decision whose marker is in End', async () => {
        const table = edited(openedTable(), (state) => {
            state.decisions[Decision.Stock] = DECISION_STEPS_TO_END[Decision.Stock]
        })
        const session = await decisionSession(table)
        expect(session.decisions.map((view) => view.available)).toEqual([false, true, true])
        session.chooseDecision(Decision.Stock)
        expect(session.stagedDecision).toBeUndefined()
    })

    it('leave out Stock when the player cannot pay any certificate’s minimum', async () => {
        const table = edited(openedTable(), (state) => {
            state.getPlayerState(DANA).cash = 1
        })
        const session = await decisionSession(table)
        expect(session.decisions[0]).toMatchObject({ decision: Decision.Stock, available: false })
    })

    it('stage a Decision on a press, and Undo pops it without undoing an action', async () => {
        const session = await decisionSession()
        session.chooseDecision(Decision.Track)
        expect(session.stagedDecision).toBe(Decision.Track)
        session.chooseDecision(Decision.Ranch)
        expect(session.stagedDecision).toBe(Decision.Ranch)
        const undoAction = vi.spyOn(session, 'undoCommittedAction')
        await session.undo()
        expect(session.stagedDecision).toBeUndefined()
        expect(undoAction).not.toHaveBeenCalled()
    })
})

describe('Stock', () => {
    it('offers each certificate the player can afford, with its minimum, and never the closed T&P', async () => {
        const session = await decisionSession()
        session.chooseDecision(Decision.Stock)
        const state = hydrated(openedTable())
        expect(session.shareOffers).toEqual(
            [RailroadId.GHH, RailroadId.KATY, RailroadId.MP, RailroadId.SP].map((railroadId) => ({
                railroadId,
                minimum: minimumBid(state, railroadId)
            }))
        )
    })

    it('leaves out a certificate whose minimum is above the player’s cash', async () => {
        const table = edited(openedTable(), (state) => {
            state.getPlayerState(DANA).cash = minimumBid(state, RailroadId.KATY)
        })
        const session = await decisionSession(table)
        session.chooseDecision(Decision.Stock)
        const cash = hydrated(table).getPlayerState(DANA).cash
        expect(session.shareOffers.every((offer) => offer.minimum <= cash)).toBe(true)
        expect(session.shareOffers.map((offer) => offer.railroadId)).toContain(RailroadId.KATY)
    })

    it('marks the offered railroads’ cards selectable', async () => {
        const session = await decisionSession()
        session.chooseDecision(Decision.Stock)
        expect(session.cardMarks.get(RailroadId.GHH)).toBe(CardMark.Selectable)
        expect(session.cardMarks.has(RailroadId.TP)).toBe(false)
    })

    it('stages the chosen certificate, then sends the Decision with it and the opening bid', async () => {
        const session = await decisionSession()
        session.chooseDecision(Decision.Stock)
        session.chooseStockRailroad(RailroadId.KATY)
        expect(session.stagedStockRailroad).toBe(RailroadId.KATY)
        const minimum = minimumBid(hydrated(openedTable()), RailroadId.KATY)
        expect(session.openingBidRange).toEqual({
            lowest: minimum,
            highest: hydrated(openedTable()).getPlayerState(DANA).cash
        })
        expect(session.cardMarks.get(RailroadId.KATY)).toBe(CardMark.Acting)
        const apply = spyOnApply()
        await session.openStock(minimum - 1)
        expect(apply).not.toHaveBeenCalled()
        await session.openStock(minimum)
        expect(sent(apply)).toEqual([
            expect.objectContaining({
                type: ActionType.ChooseStock,
                railroadId: RailroadId.KATY,
                amount: minimum
            })
        ])
    })

    it('pops the certificate, then the Decision, one Undo at a time', async () => {
        const session = await decisionSession()
        session.chooseDecision(Decision.Stock)
        session.chooseStockRailroad(RailroadId.MP)
        await session.undo()
        expect(session.stagedDecision).toBe(Decision.Stock)
        expect(session.stagedStockRailroad).toBeUndefined()
        await session.undo()
        expect(session.stagedDecision).toBeUndefined()
    })
})

describe('Ranch', () => {
    it('lights every takeable ranch once Ranch is chosen, and none before', async () => {
        const ranch = firstRanchHex()
        const table = edited(openedTable(), (state) => {
            state.railroad(RailroadId.KATY).track.push(ranch)
        })
        const session = await decisionSession(table)
        expect(session.ranchTargets).toEqual([])
        session.chooseDecision(Decision.Ranch)
        expect(session.ranchTargets).toEqual(takeableRanches(hydrated(table)))
        expect(session.ranchTargets).toEqual([ranch])
        expect(session.pickStep).toBe(PickStep.Ranch)
    })

    it('sends a lit ranch, or none, and nothing for a ranch no railroad has reached', async () => {
        const ranch = firstRanchHex()
        const table = edited(openedTable(), (state) => {
            state.railroad(RailroadId.KATY).track.push(ranch)
        })
        const session = await decisionSession(table)
        session.chooseDecision(Decision.Ranch)
        const apply = spyOnApply()
        const unreached = MAP_HEXES.find(
            (hex) => hex.kind === HexKind.Ranch && hex.id !== ranch
        )?.id
        assertExists(unreached, 'A second ranch')
        await session.chooseRanch(unreached)
        await session.chooseRanch(ranch)
        await session.chooseRanch()
        expect(sent(apply).length).toBe(2)
        expect(
            sent(apply)
                .filter(isChooseRanch)
                .map((action) => action.hexId)
        ).toEqual([ranch, undefined])
    })

    it('counts the ranches taken', async () => {
        const table = edited(openedTable(), (state) => {
            state.ranchesOnMap.splice(0, 5)
        })
        const session = await decisionSession(table)
        expect(session.ranchesTaken).toBe(5)
    })
})

describe('Track', () => {
    it('offers the railroads the player holds, not gone West, and Build nothing', async () => {
        const table = edited(openedTable(), (state) => {
            addShare(state.railroad(RailroadId.MP), DANA)
            addShare(state.railroad(RailroadId.SP), DANA)
            state.railroad(RailroadId.SP).wentWest = true
        })
        const session = await decisionSession(table)
        session.chooseDecision(Decision.Track)
        expect(session.trackChoices.map((choice) => choice.railroadId)).toEqual([
            RailroadId.GHH,
            RailroadId.MP
        ])
        const apply = spyOnApply()
        await session.chooseTrack(RailroadId.SP)
        await session.chooseTrack(RailroadId.MP)
        await session.chooseTrack()
        expect(sent(apply).length).toBe(2)
        expect(
            sent(apply)
                .filter(isChooseTrack)
                .map((action) => action.railroadId)
        ).toEqual([RailroadId.MP, undefined])
    })

    it('lights every hex the railroad may build into, each with its cost', async () => {
        const table = buildingTable()
        const session = await openSessionOn(table)
        expect(session.building).toBe(true)
        const state = hydrated(table)
        expect(session.buildTargets).toEqual(
            buildChoices(state, RailroadId.GHH, 0).map((hexId) => ({
                hexId,
                cost: buildCost(state, RailroadId.GHH, hexId)
            }))
        )
        expect(session.buildTargets.length).toBeGreaterThan(0)
        expect(session.pickStep).toBe(PickStep.Build)
        expect(session.cardMarks.get(RailroadId.GHH)).toBe(CardMark.Acting)
    })

    it('prices a hex another railroad already holds at $4', async () => {
        const table = buildingTable(
            edited(openedTable(), (state) => {
                const galveston = state.railroad(RailroadId.GHH).track[0]
                const next = buildChoices(state, RailroadId.GHH, 0)[0]
                assertExists(next, 'The GH&H can build')
                expect(galveston).not.toBe(next)
                state.railroad(RailroadId.SP).track.push(next)
            })
        )
        const session = await openSessionOn(table)
        const shared = hydrated(table).railroad(RailroadId.SP).track.at(-1)
        expect(session.buildTargets.find((target) => target.hexId === shared)?.cost).toBe(4)
    })

    it('reads the builds left, the treasury and the built hexes', async () => {
        let table = buildingTable()
        const first = (await openSessionOn(table)).buildTargets[0]
        assertExists(first, 'A first build')
        disposeSessions()
        table = act(table, { type: ActionType.BuildTrack, hexId: first.hexId })
        const session = await openSessionOn(table)
        expect(session.build).toMatchObject({
            railroadId: RailroadId.GHH,
            built: [first.hexId],
            buildsLeft: 2,
            treasury: hydrated(table).railroad(RailroadId.GHH).treasury,
            goWestPerShare: undefined
        })
    })

    it('sends a build, End track, and no build off the lit hexes', async () => {
        const session = await openSessionOn(buildingTable())
        const apply = spyOnApply()
        const first = session.buildTargets[0]
        assertExists(first, 'A first build')
        await session.buildTrack(DALLAS)
        await session.buildTrack(first.hexId)
        await session.endTrack()
        expect(sent(apply)).toEqual([
            expect.objectContaining({ type: ActionType.BuildTrack, hexId: first.hexId }),
            expect.objectContaining({ type: ActionType.EndTrack })
        ])
    })
})

describe('Go West', () => {
    // The GH&H already holds Albuquerque when its Track Decision begins.
    function westTable(): PlayedTable {
        return buildingTable(
            edited(openedTable(), (state) => {
                state.railroad(RailroadId.GHH).track.push(ALBUQUERQUE)
            })
        )
    }

    it('is allowed for a railroad that held a West hex when its decision began, at its dividend a share', async () => {
        const table = westTable()
        const session = await openSessionOn(table)
        expect(session.build?.goWestPerShare).toBe(
            dividendPerShare(hydrated(table), RailroadId.GHH)
        )
        const apply = spyOnApply()
        await session.goWest()
        expect(sent(apply)).toEqual([expect.objectContaining({ type: ActionType.GoWest })])
    })

    it('is not allowed before the railroad reaches the West, and sends nothing', async () => {
        const session = await openSessionOn(buildingTable())
        expect(session.build?.goWestPerShare).toBeUndefined()
        const apply = spyOnApply()
        await session.goWest()
        expect(apply).not.toHaveBeenCalled()
    })

    it('keeps a railroad that can only Go West among the Track choices', async () => {
        const table = edited(openedTable(), (state) => {
            const ghh = state.railroad(RailroadId.GHH)
            ghh.track.push(ALBUQUERQUE)
            ghh.treasury = 0
        })
        const session = await decisionSession(table)
        session.chooseDecision(Decision.Track)
        expect(session.trackChoices.map((choice) => choice.railroadId)).toEqual([RailroadId.GHH])
    })
})

describe('Undo of a Decision action', () => {
    it('returns to the step it was sent from: the Track choice, then Pick an action', async () => {
        const table = buildingTable()
        const session = await openSessionOn(table)
        expect(session.building).toBe(true)
        await session.undo()
        expect(session.choosingDecision).toBe(true)
        expect(session.stagedDecision).toBe(Decision.Track)
        await session.undo()
        expect(session.stagedDecision).toBeUndefined()
    })

    it('returns to the opening bid with the certificate still chosen', async () => {
        const table = act(openedTable(), {
            type: ActionType.ChooseStock,
            railroadId: RailroadId.KATY,
            amount: minimumBid(hydrated(openedTable()), RailroadId.KATY)
        })
        const session = await openSessionOn(table)
        await session.undo()
        expect(session.stagedDecision).toBe(Decision.Stock)
        expect(session.stagedStockRailroad).toBe(RailroadId.KATY)
    })
})

describe('the busy guard', () => {
    it('offers no control, pick or selectable card while a save is in flight', async () => {
        const { session, release } = await openSessionHoldingSaves(buildingTable())
        const first = session.buildTargets[0]
        assertExists(first, 'A first build')
        const building = session.buildTrack(first.hexId)
        expect(session.busy).toBe(true)
        expect(session.canAct).toBe(false)
        expect(session.buildTargets).toEqual([])
        expect(session.picks).toEqual([])
        expect(session.pickStep).toBe(PickStep.Build)
        const apply = spyOnApply()
        await session.endTrack()
        expect(apply).not.toHaveBeenCalled()
        apply.mockRestore()
        release()
        await building
    })

    it('stages nothing while a save is in flight', async () => {
        const { session, release } = await openSessionHoldingSaves(openedTable())
        session.chooseDecision(Decision.Ranch)
        const taking = session.chooseRanch()
        expect(session.canAct).toBe(false)
        session.chooseDecision(Decision.Track)
        expect(session.stagedDecision).toBe(Decision.Ranch)
        expect(session.cardMarks.size).toBe(0)
        release()
        await taking
    })
})
