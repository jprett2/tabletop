import { flushSync } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import { Color, assertExists } from '@tabletop/common'
import {
    ActionType,
    MachineState,
    RAILROAD_IDS,
    boardMap,
    buildableRailroads,
    legalPlacements,
    type RailroadId
} from '@tabletop/sncf'
import {
    act,
    disposeSessions,
    edited,
    hydrated,
    onTheClock,
    openAsPlayerPreferring,
    openSeatView,
    openSessionHoldingSaves,
    openSessionOn,
    seatViewOf,
    startTable,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import { SncfSeatPalette } from '$lib/definitions/seatPalette.js'
import type { SncfGameSession } from './session.svelte.js'

afterEach(() => disposeSessions())

// Lets an action's new state reach the session and its views.
async function settled(session: SncfGameSession) {
    flushSync()
    await session.waitForVisibleTransitionSettled()
    flushSync()
}

// The seat on the clock picks the first railroad it may build, places one track at the first hex
// that railroad may enter, and ends the build.
function buildOne(table: PlayedTable): PlayedTable {
    const state = hydrated(table)
    const board = boardMap(state.mapId)
    const [railroadId] = buildableRailroads(board, state)
    assertExists(railroadId, 'Some railroad can build')
    const chosen = act(table, { type: ActionType.ChooseBuild, railroadId })
    const [hexId] = legalPlacements(board, hydrated(chosen), railroadId)
    assertExists(hexId, 'The railroad has a hex to enter')
    const built = act(chosen, { type: ActionType.BuildTrack, hexId })
    return built.state.machineState === MachineState.Building
        ? act(built, { type: ActionType.EndBuild })
        : built
}

// The colours the seat on the clock holds, from the whole state.
function heldBy(table: PlayedTable, playerId: string): RailroadId[] {
    const player = hydrated(table).getPlayerState(playerId)
    return RAILROAD_IDS.filter((railroadId) => player.sharesOf(railroadId) > 0)
}

// The seat on the clock sells the first colour it holds and buys one of the first other railroad
// with a share in its box.
function tradeOne(table: PlayedTable): PlayedTable {
    const [sold] = heldBy(table, onTheClock(table))
    assertExists(sold, 'The seat holds a share')
    const afterSale = act(table, { type: ActionType.SellShare, railroadId: sold })
    const bought = RAILROAD_IDS.find(
        (railroadId) => railroadId !== sold && afterSale.state.boxes[railroadId] > 0
    )
    assertExists(bought, 'Another railroad has a share in its box')
    return act(afterSale, { type: ActionType.BuyShares, railroadId: bought, count: 1 })
}

// What a session offers its player now, as the action panel and the map read it.
function offers(session: SncfGameSession) {
    return {
        canAct: session.canAct,
        buildChoices: [...session.buildChoices],
        sellChoices: session.sellChoices.map((choice) => ({ ...choice })),
        legalHexes: [...session.legalHexes],
        buyChoices: session.buyChoices.map((choice) => ({ ...choice })),
        canEndBuild: session.canEndBuild,
        myScore: session.myScore,
        myShares: session.myShares && { ...session.myShares }
    }
}

describe('the session on the fixture map', () => {
    it('plays a hotseat game through the session: a build, then a sale and a buy, seat by seat', async () => {
        const start = startTable(4)
        const dana = await openSessionOn(start)
        expect(dana.actingPlayerId).toBe('dana')
        expect(dana.choosingAction).toBe(true)
        const [railroadId] = dana.buildChoices
        assertExists(railroadId, 'Dana may build')
        await dana.chooseBuild(railroadId)
        await settled(dana)
        expect(dana.building).toBe(true)
        expect(dana.buildingRailroadId).toBe(railroadId)
        expect(dana.trackLeft).toBe(5)
        expect(dana.canEndBuild).toBe(false)
        const [hexId] = dana.legalHexes
        assertExists(hexId, 'The railroad has a hex to enter')
        await dana.buildTrack(hexId)
        await settled(dana)
        expect(dana.gameState.track[hexId]).toContain(railroadId)
        if (dana.building) {
            expect(dana.trackLeft).toBe(4)
            expect(dana.canEndBuild).toBe(true)
            await dana.endBuild()
            await settled(dana)
        }
        expect(dana.actingPlayerId).toBe('rhys')
        expect(dana.choosingAction).toBe(true)

        const [sale] = dana.sellChoices.filter((choice) => choice.sellable)
        assertExists(sale, 'Rhys may sell')
        await dana.sellShare(sale.railroadId)
        await settled(dana)
        expect(dana.buying).toBe(true)
        expect(dana.soldRailroadId).toBe(sale.railroadId)
        const buy = dana.buyChoices.find((choice) => choice.one)
        assertExists(buy, 'Rhys may buy')
        await dana.buyShares(buy.railroadId, 1)
        await settled(dana)
        expect(dana.actingPlayerId).toBe('ann')
        expect(dana.choosingAction).toBe(true)
    })

    it('offers each seat, on its own projected view, the choices the whole state offers it, and holds no other seat’s shares', async () => {
        const rhysTurn = buildOne(startTable(4))
        const [sold] = heldBy(rhysTurn, 'rhys')
        assertExists(sold, 'Rhys holds a share')
        const positions = [
            startTable(4),
            rhysTurn,
            act(rhysTurn, { type: ActionType.SellShare, railroadId: sold }),
            tradeOne(rhysTurn)
        ]
        const chosen = tradeOne(rhysTurn)
        const state = hydrated(chosen)
        const [annRailroad] = buildableRailroads(boardMap(state.mapId), state)
        assertExists(annRailroad, 'Ann may build')
        positions.push(act(chosen, { type: ActionType.ChooseBuild, railroadId: annRailroad }))

        for (const table of positions) {
            const playerId = onTheClock(table)
            const whole = await openSessionOn(table)
            const own = await openSeatView(table, playerId)
            expect(own.myPlayerId).toBe(playerId)
            expect(offers(own)).toEqual(offers(whole))
            const view = seatViewOf(table, playerId)
            for (const player of view.state.players) {
                expect(player.shares === undefined).toBe(player.playerId !== playerId)
            }
        }
    })

    it('offers a seat that is not acting nothing on its own view, and names the seat it waits for', async () => {
        const table = buildOne(startTable(4))
        const ann = await openSeatView(table, 'ann')
        expect(ann.actingPlayerId).toBe('rhys')
        expect(offers(ann)).toMatchObject({
            canAct: false,
            buildChoices: [],
            sellChoices: [],
            legalHexes: [],
            buyChoices: []
        })
        expect(ann.waitingFor).toBe('Rhys')
        expect(ann.myShares).toEqual(
            Object.fromEntries(
                RAILROAD_IDS.map((id) => [id, hydrated(table).getPlayerState('ann').sharesOf(id)])
            )
        )
    })

    it('shows a seat its own shares and their score now, and every seat’s share count from the stored count', async () => {
        const table = edited(startTable(4), (state) => {
            state.points['railroad.red'] = 6
            state.points['railroad.blue'] = 3
            const dana = state.getPlayerState('dana')
            dana.shares = { 'railroad.red': 2, 'railroad.blue': 1 }
            dana.shareCount = 3
        })
        const dana = await openSeatView(table, 'dana')
        expect(dana.myShares).toMatchObject({ 'railroad.red': 2, 'railroad.blue': 1 })
        expect(dana.myScore).toBe(15)
        expect(dana.stockLimit).toBe(15)
        expect(dana.turnOrder.map((playerId) => dana.shareCountOf(playerId))).toEqual(
            hydrated(table).players.map((player) => player.shareCount)
        )
    })

    it('offers every held colour to sell, a colour whose sale leaves no buy greyed', async () => {
        const table = edited(startTable(4), (state) => {
            for (const railroadId of RAILROAD_IDS) state.boxes[railroadId] = 0
            state.boxes['railroad.blue'] = 3
            const dana = state.getPlayerState('dana')
            dana.shares = { 'railroad.red': 1, 'railroad.blue': 2 }
            dana.shareCount = 3
        })
        const dana = await openSessionOn(table)
        expect(dana.sellChoices).toEqual([
            { railroadId: 'railroad.red', count: 1, sellable: true },
            { railroadId: 'railroad.blue', count: 2, sellable: false }
        ])
    })

    it('greys the colour just sold and an empty box in the buy row, and offers “2” only where the box holds two', async () => {
        const table = act(
            edited(startTable(4), (state) => {
                state.boxes['railroad.green'] = 0
                state.boxes['railroad.yellow'] = 1
                const dana = state.getPlayerState('dana')
                dana.shares = { 'railroad.black': 1 }
                dana.shareCount = 1
            }),
            { type: ActionType.SellShare, railroadId: 'railroad.black' }
        )
        const dana = await openSessionOn(table)
        expect(
            dana.buyChoices.map(({ railroadId, one, two, sold }) => [railroadId, one, two, sold])
        ).toEqual([
            ['railroad.red', true, true, false],
            ['railroad.blue', true, true, false],
            ['railroad.green', false, false, false],
            ['railroad.yellow', true, false, false],
            ['railroad.purple', true, true, false],
            ['railroad.black', false, false, true]
        ])
        await dana.buyShares('railroad.green', 1)
        await settled(dana)
        await dana.buyShares('railroad.yellow', 2)
        await dana.buyShares('railroad.black', 1)
        await settled(dana)
        expect(dana.buying).toBe(true)
    })

    it('shows Undo only within the player’s own turn: after a pick, a track or a sale, never while choosing or for another seat', async () => {
        const start = startTable(4)
        const dana = await openSessionOn(start)
        expect(dana.undoShown).toBe(false)
        const [railroadId] = dana.buildChoices
        assertExists(railroadId, 'Dana may build')
        await dana.chooseBuild(railroadId)
        await settled(dana)
        expect(dana.undoShown).toBe(true)
        const [hexId] = dana.legalHexes
        assertExists(hexId, 'A hex to enter')
        await dana.buildTrack(hexId)
        await settled(dana)
        expect(dana.undoShown).toBe(true)
        await dana.undo()
        await settled(dana)
        expect(dana.gameState.track[hexId] ?? []).not.toContain(railroadId)
        expect(dana.building).toBe(true)

        const rhysTurn = buildOne(start)
        const [sold] = heldBy(rhysTurn, 'rhys')
        assertExists(sold, 'Rhys holds a share')
        const rhysView = await openSeatView(
            act(rhysTurn, { type: ActionType.SellShare, railroadId: sold }),
            'rhys'
        )
        expect(rhysView.buying).toBe(true)
        expect(rhysView.undoShown).toBe(true)
        const annView = await openSeatView(
            act(rhysTurn, { type: ActionType.SellShare, railroadId: sold }),
            'ann'
        )
        expect(annView.undoShown).toBe(false)
    })

    it('sends nothing more and offers nothing, on the map or the Railroads panel, while a save is in flight', async () => {
        const { session, release } = await openSessionHoldingSaves(startTable(4))
        const [railroadId, other] = session.buildChoices
        assertExists(railroadId, 'Dana may build')
        assertExists(other, 'Another railroad may build')
        const pick = session.chooseBuild(railroadId)
        expect(session.busy).toBe(true)
        expect(session.canAct).toBe(false)
        expect(session.choosingAction || session.building).toBe(true)
        expect(session.legalHexes).toEqual([])
        expect(session.railroadRows.some((row) => row.buildable)).toBe(false)
        await session.chooseBuild(other)
        await settled(session)
        await session.sellShare('railroad.red')
        release()
        await pick
        await settled(session)
        expect(session.buildingRailroadId).toBe(railroadId)
        expect(
            session.actions.filter((action) => action.type === ActionType.ChooseBuild)
        ).toHaveLength(1)
    })

    it('reads the round from the turn manager in the status line: round 2 once every seat has had a turn', async () => {
        let table = startTable(4)
        expect((await openSessionOn(table)).statusLine).toBe('Round 1 · Empty boxes 0 of 5')
        for (let turn = 0; turn < 3; turn++) {
            table = turn % 2 === 0 ? buildOne(table) : tradeOne(table)
        }
        expect((await openSessionOn(table)).statusLine).toBe('Round 1 · Empty boxes 0 of 5')
        table = buildOne(table)
        expect((await openSessionOn(table)).statusLine).toBe('Round 2 · Empty boxes 0 of 5')
        const emptied = edited(table, (state) => {
            state.boxes['railroad.red'] = 0
        })
        expect((await openSessionOn(emptied)).statusLine).toBe('Round 2 · Empty boxes 1 of 5')
    })

    it('draws a green seat mint, the green a viewer prefers included, so no seat reads as the Green railroad', async () => {
        const mint = SncfSeatPalette[Color.Green]?.fill
        expect(mint).toBe('#84e8c0')
        const sixSeats = await openSessionOn(startTable(6))
        const greenSeat = sixSeats.gameState.players.find((player) => player.color === Color.Green)
        assertExists(greenSeat, 'Six seats deal green')
        expect(sixSeats.colors.getPlayerBgColorValue(greenSeat.playerId)).toBe(mint)

        const fourSeats = startTable(4)
        expect(hydrated(fourSeats).players.map((player) => player.color)).not.toContain(Color.Green)
        const ann = await openAsPlayerPreferring(fourSeats, 'ann', [Color.Green])
        expect(ann.colors.getPlayerColor('ann')).toBe(Color.Green)
        expect(ann.colors.getPlayerBgColorValue('ann')).toBe(mint)
    })
})
