import { flushSync } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { GulfMobileOhioGameSession } from './session.svelte.js'
import {
    ActionType,
    MachineState,
    auctionableCommonIds,
    buildLimits,
    charterableRailroadIds,
    cubeVpTotal,
    cubesLeft,
    homeOptions,
    isEndGame,
    isPlaceCube,
    leadingColours,
    presidentialRailroadIds,
    treasuryOf,
    legalPlacements,
    railroadsIn,
    type HexId
} from '@tabletop/gulf-mobile-ohio'
import {
    act,
    actAll,
    disposeSessions,
    hydrated,
    onTheClock,
    openSessionHoldingSaves,
    openSessionOn,
    othersDropOut,
    startTable,
    useLargeBoard,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import { tableWhere } from '$lib/testing/scriptedPlay.js'

useLargeBoard()

async function settled(session: GulfMobileOhioGameSession) {
    flushSync()
    await session.waitForVisibleTransitionSettled()
    flushSync()
}

afterEach(() => disposeSessions())

// Dana charters the forced first railroad for $9 and wins it alone: its colour and its printed
// home are the game's, so her build of it opens at once.
function firstCharterBuild(price = 9): PlayedTable {
    return othersDropOut(
        actAll(startTable(), [
            { type: ActionType.CharterRailroad, railroadId: 'south-sc' },
            { type: ActionType.PlaceBid, amount: price }
        ])
    )
}

function legalNow(table: PlayedTable): HexId[] {
    const state = hydrated(table)
    const building = state.building
    if (!building) throw new Error('No build is open')
    return legalPlacements(state.board, state, building.railroadId, buildLimits(state, building))
}

describe('the board’s picks', () => {
    it('rings each hex a cube may go in, the engine’s legal placements, each tagged $3', async () => {
        const table = firstCharterBuild()
        const session = await openSessionOn(table)
        expect(session.pickStep).toBe('build')
        expect(session.picks.map((pick) => pick.hexId)).toEqual(legalNow(table))
        expect(session.picks.every((pick) => pick.tag === '$3')).toBe(true)
    })

    it('places the cube in the ringed hex chosen, and rings the next ones', async () => {
        const table = firstCharterBuild()
        const session = await openSessionOn(table)
        const [hexId] = legalNow(table)
        await session.chooseHex(hexId)
        await settled(session)
        expect(railroadsIn(session.gameState.track, hexId)).toEqual(['south-sc'])
        const next = act(table, { type: ActionType.PlaceCube, hexId })
        expect(session.picks.map((pick) => pick.hexId)).toEqual(legalNow(next))
    })

    it('rings nothing, and places nothing, while a save is in flight', async () => {
        const table = firstCharterBuild()
        const { session, release } = await openSessionHoldingSaves(table)
        const [first, second] = legalNow(table)
        const placing = session.chooseHex(first)
        flushSync()
        expect(session.busy).toBe(true)
        expect(session.picks).toEqual([])
        await session.chooseHex(second)
        release()
        await placing
        flushSync()
        expect(railroadsIn(session.gameState.track, second)).toEqual([])
        expect(railroadsIn(session.gameState.track, first)).toEqual(['south-sc'])
    })

    it('names the railroads in a hex by abbreviation, for the tag a hover or long press shows', async () => {
        const table = firstCharterBuild()
        const [hexId] = legalNow(table)
        const session = await openSessionOn(act(table, { type: ActionType.PlaceCube, hexId }))
        expect(session.railroadTagOf(hexId)).toEqual([{ railroadId: 'south-sc', text: 'A' }])
        const empty = hydrated(table).board.hexes.find((hex) => hex.id !== hexId)
        expect(empty && session.railroadTagOf(empty.id)).toEqual([])
    })
})

// A turn after the first, its player choosing among the actions on offer.
function laterActionChoice(): PlayedTable {
    return tableWhere(
        (table) =>
            table.state.machineState === MachineState.ChoosingAction &&
            !table.state.firstCharterForced &&
            auctionableCommonIds(hydrated(table)).length > 0
    )
}

describe('the action choice', () => {
    it('offers the game’s forced first charter alone, as one button that charters it', async () => {
        const session = await openSessionOn(startTable())
        expect(session.choosingAction).toBe(true)
        expect(session.forcedRailroadId).toBe('south-sc')
        expect(session.actionChoices).toBeUndefined()
        expect(session.pickableRailroadIds).toEqual(['south-sc'])
        await session.chooseRailroad('south-sc')
        await settled(session)
        expect(session.gameState.machineState).toBe(MachineState.Bidding)
        expect(session.gameState.auction).toMatchObject({
            railroadId: 'south-sc',
            share: 'charter'
        })
    })

    it('offers the four actions, only those on offer pressable, Pass among them', async () => {
        const table = laterActionChoice()
        const session = await openSessionOn(table)
        const valid = session.validActionTypes
        expect(session.forcedRailroadId).toBeUndefined()
        expect(session.actionChoices).toEqual({
            charter: valid.includes(ActionType.CharterRailroad),
            common: valid.includes(ActionType.AuctionCommon),
            presidential: valid.includes(ActionType.PresidentialExpansion),
            pass: true
        })
        expect(session.actionChoices?.common).toBe(true)
    })

    it('stages an action on its first press and offers its railroads, which Undo takes back', async () => {
        const table = laterActionChoice()
        const session = await openSessionOn(table)
        expect(session.undoShown).toBe(false)
        session.chooseAction('common')
        flushSync()
        expect(session.stagedAction).toBe('common')
        expect(session.pickableRailroadIds).toEqual(auctionableCommonIds(hydrated(table)))
        expect(session.undoShown).toBe(true)
        await session.undo()
        flushSync()
        expect(session.stagedAction).toBeUndefined()
        expect(session.pickableRailroadIds).toEqual([])
        expect(session.undoShown).toBe(false)
    })

    it('sends the railroad chosen with the action staged', async () => {
        const table = laterActionChoice()
        const session = await openSessionOn(table)
        const [railroadId] = auctionableCommonIds(hydrated(table))
        session.chooseAction('common')
        flushSync()
        await session.chooseRailroad(railroadId)
        await settled(session)
        expect(session.gameState.auction).toMatchObject({ railroadId, share: 'common' })
    })

    it('refuses an action not on offer, and a railroad its action does not offer', async () => {
        // A later turn whose player may charter but presides over no railroad, so Presidential
        // Expansion is not on offer; the railroad chartered first is no longer charterable.
        const table = tableWhere((candidate) => {
            if (
                candidate.state.machineState !== MachineState.ChoosingAction ||
                candidate.state.firstCharterForced
            ) {
                return false
            }
            const state = hydrated(candidate)
            return (
                charterableRailroadIds(state).length > 0 &&
                presidentialRailroadIds(state, onTheClock(candidate)).length === 0
            )
        })
        const session = await openSessionOn(table)
        expect(session.actionChoices).toMatchObject({ charter: true, presidential: false })

        session.chooseAction('presidential')
        flushSync()
        expect(session.stagedAction).toBeUndefined()
        expect(session.pickableRailroadIds).toEqual([])

        const charterable = charterableRailroadIds(hydrated(table))
        const notCharterable = hydrated(table).board.railroads.find(
            (railroad) => !charterable.includes(railroad.id)
        )
        if (!notCharterable) throw new Error('Every railroad is still charterable')
        session.chooseAction('charter')
        flushSync()
        expect(session.stagedAction).toBe('charter')
        // The session swallows an action the engine refuses, so watch what it is asked to send.
        const sent = vi.spyOn(session, 'applyAction')
        await session.chooseRailroad(notCharterable.id)
        await settled(session)
        expect(sent).not.toHaveBeenCalled()
        expect(session.gameState.machineState).toBe(MachineState.ChoosingAction)
        expect(session.gameState.actionCount).toBe(table.state.actionCount)
        expect(session.stagedAction).toBe('charter')
    })

    it('passes at once, and the next seat is on the clock', async () => {
        const table = laterActionChoice()
        const session = await openSessionOn(table)
        const before = session.actingPlayerId
        await session.pass()
        await settled(session)
        expect(session.actingPlayerId).not.toBe(before)
        expect(session.waitingLine).toBe(
            `${session.getPlayerName(session.actingPlayerId ?? '')} to act`
        )
    })

    it('sends nothing more, and stages nothing, until the save lands', async () => {
        const table = laterActionChoice()
        const { session, release } = await openSessionHoldingSaves(table)
        const passing = session.pass()
        flushSync()
        expect(session.busy).toBe(true)
        expect(session.canAct).toBe(false)
        expect(session.choosingAction).toBe(true)
        session.chooseAction('common')
        flushSync()
        expect(session.stagedAction).toBeUndefined()
        release()
        await passing
        await settled(session)
        expect(session.gameState.consecutivePasses).toBe(table.state.consecutivePasses + 1)
    })
})

describe('Undo', () => {
    it('hides during an auction and shows once a cube of the player’s build is placed', async () => {
        const auction = actAll(startTable(), [
            { type: ActionType.CharterRailroad, railroadId: 'south-sc' },
            { type: ActionType.PlaceBid, amount: 9 }
        ])
        expect((await openSessionOn(auction)).undoShown).toBe(false)
        const build = firstCharterBuild()
        expect((await openSessionOn(build)).undoShown).toBe(false)
        const [hexId] = legalNow(build)
        const placed = act(build, { type: ActionType.PlaceCube, hexId })
        expect((await openSessionOn(placed)).undoShown).toBe(true)
    })
})

// Dana opened the Charter auction of the forced railroad at $9, Rhys raised to $10, Ann dropped
// out: Tovah is to bid.
function charterAuction(): PlayedTable {
    return actAll(startTable(), [
        { type: ActionType.CharterRailroad, railroadId: 'south-sc' },
        { type: ActionType.PlaceBid, amount: 9 },
        { type: ActionType.PlaceBid, amount: 10 },
        { type: ActionType.DropOut }
    ])
}

describe('the auction', () => {
    it('lists the seats in bidding order with their bids, who is out and the seat to bid', async () => {
        const session = await openSessionOn(charterAuction())
        expect(session.bidding).toBe(true)
        expect(session.auctionView).toEqual({
            railroadId: 'south-sc',
            share: 'charter',
            seats: [
                { playerId: 'dana', bid: 9, passed: false },
                { playerId: 'rhys', bid: 10, passed: false },
                { playerId: 'ann', bid: undefined, passed: true },
                { playerId: 'tovah', bid: undefined, passed: false }
            ],
            currentBidderId: 'tovah',
            leastBid: 11,
            cash: 30
        })
    })

    it('bids the amount stepped to, and the next seat is to bid', async () => {
        const session = await openSessionOn(charterAuction())
        await session.placeBid(12)
        await settled(session)
        expect(session.auctionView?.seats.find((seat) => seat.playerId === 'tovah')?.bid).toBe(12)
        expect(session.auctionView?.currentBidderId).toBe('dana')
        expect(session.auctionView?.leastBid).toBe(13)
    })

    it('drops the seat out for good', async () => {
        const session = await openSessionOn(charterAuction())
        await session.dropOut()
        await settled(session)
        expect(session.auctionView?.seats.find((seat) => seat.playerId === 'tovah')?.passed).toBe(
            true
        )
        expect(session.auctionView?.currentBidderId).toBe('dana')
    })

    it('refuses a bid under the least or over the bidder’s cash', async () => {
        const table = charterAuction()
        const session = await openSessionOn(table)
        await session.placeBid(10)
        await session.placeBid(31)
        await settled(session)
        expect(session.gameState.auction).toEqual(table.state.auction)
    })

    it('names a Common share’s auction by its railroad, which has its colour', async () => {
        const table = tableWhere(
            (candidate) =>
                candidate.state.machineState === MachineState.Bidding &&
                candidate.state.auction?.share === 'common'
        )
        const session = await openSessionOn(table)
        expect(session.auctionView?.share).toBe('common')
        const railroadId = session.auctionView?.railroadId
        expect(railroadId && session.gameState.railroads[railroadId]?.status).toBe('chartered')
    })
})

describe('a charter’s colour and home city', () => {
    it('offers each tied colour with its cubes left, and charters the railroad in the one chosen', async () => {
        const table = tableWhere(
            (candidate) =>
                candidate.state.machineState === MachineState.ChoosingColour &&
                leadingColours(hydrated(candidate)).length > 1
        )
        const session = await openSessionOn(table)
        const state = hydrated(table)
        const tied = leadingColours(state)
        expect(session.choosingColour).toBe(true)
        expect(session.colourChoices).toEqual(
            tied.map((colour) => ({ colour, left: cubesLeft(state, colour) }))
        )
        expect(session.picks).toEqual([])
        const railroadId = session.charterRailroadId
        await session.chooseColour(tied[1])
        await settled(session)
        expect(railroadId && session.gameState.railroads[railroadId]).toMatchObject({
            status: 'chartered',
            colour: tied[1]
        })
    })

    it('offers the start cities, the open ones as buttons and gold rings on the map with no tag', async () => {
        const table = tableWhere(
            (candidate) => candidate.state.machineState === MachineState.ChoosingHome
        )
        const session = await openSessionOn(table)
        const state = hydrated(table)
        const building = state.building
        if (!building) throw new Error('No charter is in progress')
        const open = homeOptions(state.board, state, building.railroadId, treasuryOf(building))
        expect(session.choosingHome).toBe(true)
        expect(session.homeChoices).toEqual(
            state.board
                .railroad(building.railroadId)
                .startCityIds.map((cityId) => ({ cityId, open: open.includes(cityId) }))
        )
        expect(session.pickStep).toBe('home')
        expect(session.picks).toEqual(
            open.map((cityId) => ({ hexId: state.board.cityHexId(cityId), tag: undefined }))
        )
    })

    it('takes the home city from its ring on the map as from its button', async () => {
        const table = tableWhere(
            (candidate) => candidate.state.machineState === MachineState.ChoosingHome
        )
        const session = await openSessionOn(table)
        const [pick] = session.picks
        const railroadId = session.charterRailroadId
        await session.chooseHex(pick.hexId)
        await settled(session)
        expect(session.gameState.machineState).toBe(MachineState.Building)
        expect(session.picks.map((next) => next.hexId)).toEqual([pick.hexId])
        expect(railroadId && railroadsIn(session.gameState.track, pick.hexId)).not.toContain(
            railroadId
        )
        expect(session.undoShown).toBe(true)
    })
})

describe('the build band', () => {
    it('shows the money left and the victory points the build has scored so far', async () => {
        const table = firstCharterBuild()
        const session = await openSessionOn(table)
        expect(session.buildView).toEqual({ railroadId: 'south-sc', moneyLeft: 9, vp: 0 })
        const [hexId] = legalNow(table)
        const placed = act(table, { type: ActionType.PlaceCube, hexId })
        const cube = placed.actions.findLast(isPlaceCube)
        const after = await openSessionOn(placed)
        expect(after.buildView).toEqual({
            railroadId: 'south-sc',
            moneyLeft: 6,
            vp: cube?.metadata ? cubeVpTotal(cube.metadata.vp) : -1
        })
    })

    it('offers Finish build only once the engine does: not before a charter reaches its second city', async () => {
        const session = await openSessionOn(firstCharterBuild())
        expect(session.finishOffered).toBe(false)
        await session.finishBuild()
        await settled(session)
        expect(session.gameState.machineState).toBe(MachineState.Building)
    })

    it('holds Finish build alone when nothing can be paid for, and finishes on it', async () => {
        const choice = laterActionChoice()
        const [railroadId] = auctionableCommonIds(hydrated(choice))
        const won = othersDropOut(
            actAll(choice, [
                { type: ActionType.AuctionCommon, railroadId },
                { type: ActionType.PlaceBid, amount: 0 }
            ])
        )
        const session = await openSessionOn(won)
        expect(session.building).toBe(true)
        expect(session.buildView?.moneyLeft).toBe(0)
        expect(session.picks).toEqual([])
        expect(session.finishOffered).toBe(true)
        await session.finishBuild()
        await settled(session)
        expect(session.gameState.machineState).not.toBe(MachineState.Building)
    })
})

describe('the end panel', () => {
    it('ranks every player once the game has ended, and shows the winner line, not the called ending, were the end’s record missing', async () => {
        const ended = tableWhere((table) => table.state.machineState === MachineState.Ended)
        const session = await openSessionOn(ended)
        await settled(session)
        expect(session.endPanel.kind).toBe('ranking')
        const winners = ended.state.winningPlayerIds
        expect(winners.length).toBeGreaterThan(0)
        const line = session.winnerLine
        expect(line).toMatch(/ wins$| share the win$/)

        const unrecorded = {
            ...ended,
            actions: ended.actions.map((action) =>
                isEndGame(action) ? { ...action, metadata: undefined } : action
            )
        }
        const bare = await openSessionOn(unrecorded)
        await settled(bare)
        expect(bare.gameEnd).toBeUndefined()
        expect(bare.endPanel).toEqual({ kind: 'winner', winnerIds: winners })
        expect(bare.winnerLine).toBe(line)
    })
})
