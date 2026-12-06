import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushSync } from 'svelte'
import {
    ActionSpace,
    ActionType,
    IBERIAN_MAP,
    MachineState,
    buildPrice,
    buildSituation,
    legalNextHexes,
    type HexId
} from '@tabletop/iberian-railways'
import {
    HEX,
    act,
    disposeSessions,
    edited,
    hydrated,
    openSessionAsViewer,
    openSessionHoldingSaves,
    openSessionOn,
    settled,
    startTable,
    withTrack,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import type { IberianRailwaysGameSession } from './session.svelte.js'

afterEach(() => {
    disposeSessions()
    vi.restoreAllMocks()
})

function press(session: IberianRailwaysGameSession, ...hexIds: HexId[]) {
    for (const hexId of hexIds) {
        session.pressHex(hexId)
        flushSync()
    }
}

function choices(session: IberianRailwaysGameSession) {
    return Object.fromEntries(session.actionChoices.map((choice) => [choice.space, choice.enabled]))
}

function chose(space: ActionSpace, table: PlayedTable = startTable()): PlayedTable {
    return act(table, { type: ActionType.ChooseAction, space })
}

// Dana has started in Madrid and Toledo and her marker is on Start, so she may Expand.
function danaMayExpand(): PlayedTable {
    const table = withTrack(startTable(), { dana: [HEX.madridSouth, HEX.toledo] })
    return edited(table, (state) => {
        state.getPlayerState('dana').lastAction = ActionSpace.Start
        state.getPlayerState('dana').cash = 3
        state.getPlayerState('dana').loans = 1
    })
}

describe('a four-seat hotseat game played through the session', () => {
    it('plays the first turn: Dana starts, Rhys starts, Ann purchases and Tovah merges nothing', async () => {
        const session = await openSessionOn(startTable(4))
        expect(session.myStep).toBe(true)
        expect(session.canAct).toBe(true)
        expect(session.actingPlayerId).toBe('dana')

        await session.chooseAction(ActionSpace.Start)
        await settled(session)
        expect(session.buildAction).toBe(ActionSpace.Start)
        press(session, HEX.madridSouth, HEX.toledo)
        await session.buildTrack()
        await settled(session)
        expect(session.payingOff).toBe(true)
        await session.keepLoans()
        await settled(session)

        expect(session.actingPlayerId).toBe('rhys')
        await session.chooseAction(ActionSpace.Start)
        await settled(session)
        press(session, HEX.porto, HEX.coimbra)
        await session.buildTrack()
        await settled(session)
        if (session.payingOff) {
            await session.keepLoans()
            await settled(session)
        }

        expect(session.actingPlayerId).toBe('ann')
        await session.chooseAction(ActionSpace.Purchase)
        await settled(session)
        session.pickCard('card.lisbon')
        flushSync()
        await session.buy()
        await settled(session)

        expect(session.actingPlayerId).toBe('tovah')
        await session.chooseAction(ActionSpace.Merge)
        await settled(session)
        expect(session.buildRings).toEqual([])
        await session.buildNothing()
        await settled(session)

        const state = session.gameState
        expect(state.machineState).toBe(MachineState.ChoosingAction)
        expect(session.turnNumber).toBe(2)
        expect(session.actingPlayerId).toBe('dana')
        expect(state.track.map((cube) => [cube.playerId, cube.hexId])).toEqual([
            ['dana', HEX.madridSouth],
            ['dana', HEX.toledo],
            ['rhys', HEX.porto],
            ['rhys', HEX.coimbra]
        ])
        expect(state.cards['card.lisbon']?.playerId).toBe('ann')
        expect(session.actionRows).toEqual([
            { space: ActionSpace.Start, playerIds: ['dana', 'rhys'] },
            { space: ActionSpace.Expand, playerIds: [] },
            { space: ActionSpace.Merge, playerIds: ['tovah'] },
            { space: ActionSpace.Purchase, playerIds: ['ann'] }
        ])
    })
})

describe('choosing an action', () => {
    it('offers the four spaces with the one holding the player’s marker greyed', async () => {
        const session = await openSessionOn(startTable())
        expect(session.choosingAction).toBe(true)
        expect(choices(session)).toEqual({
            start: true,
            expand: false,
            merge: true,
            purchase: true
        })
    })

    it('sends nothing for the greyed space', async () => {
        const session = await openSessionOn(startTable())
        const apply = vi.spyOn(session, 'applyAction')
        await session.chooseAction(ActionSpace.Expand)
        expect(apply).not.toHaveBeenCalled()
    })
})

describe('the build rings', () => {
    it('rings every hex the engine offers a Start’s first cube, each tagged with that cube’s price', async () => {
        const session = await openSessionOn(chose(ActionSpace.Start))
        const situation = buildSituation(hydrated(chose(ActionSpace.Start)), 'dana')
        const offered = legalNextHexes(situation, ActionSpace.Start, [])
        expect(session.buildRings.map((ring) => ring.hexId)).toEqual(offered)
        expect(offered.length).toBeGreaterThan(IBERIAN_MAP.hexes.length / 2)
        for (const ring of session.buildRings) {
            expect(ring.step).toBe(buildPrice(IBERIAN_MAP, [], [ring.hexId]))
        }
        expect(session.buildRings.some((ring) => ring.hexId === HEX.madridInner)).toBe(false)
    })

    it('rings no second Madrid hex once one is staged, and tags each next cube with what it adds', async () => {
        const session = await openSessionOn(chose(ActionSpace.Start))
        press(session, HEX.madridSouth)
        const ringed = session.buildRings.map((ring) => ring.hexId)
        expect(ringed).toContain(HEX.toledo)
        expect(ringed).not.toContain(HEX.madridWest)
        expect(ringed).not.toContain(HEX.madridInner)
        const toledo = session.buildRings.find((ring) => ring.hexId === HEX.toledo)
        expect(toledo?.step).toBe(4)
        const river = session.buildRings.find((ring) => ring.hexId === 'hex.9-15')
        expect(river?.step).toBe(5)
    })

    it('rings nothing for an insolvent player', async () => {
        const table = edited(chose(ActionSpace.Start), (state) => {
            state.getPlayerState('dana').loans = 16
        })
        const session = await openSessionOn(table)
        expect(session.insolvent).toBe(true)
        expect(session.buildRings).toEqual([])
        expect(session.boardPicks).toEqual([])
    })
})

describe('the staged build', () => {
    it('reads the count, the price, the loans from current cash and the income it adds', async () => {
        const session = await openSessionOn(chose(ActionSpace.Start))
        press(session, HEX.madridSouth)
        expect(session.stagedBuild).toMatchObject({
            action: ActionSpace.Start,
            hexIds: [HEX.madridSouth],
            price: 3,
            loansNeeded: 1,
            incomeGained: 6,
            legal: false
        })
        press(session, HEX.toledo)
        expect(session.stagedBuild).toMatchObject({
            hexIds: [HEX.madridSouth, HEX.toledo],
            price: 7,
            loansNeeded: 2,
            incomeGained: 8,
            legal: true
        })
    })

    it('folds the second player’s income, the occupied hex and the hills into the figures', async () => {
        const table = withTrack(danaMayExpand(), { tovah: [HEX.cordoba] })
        const session = await openSessionOn(chose(ActionSpace.Expand, table))
        press(session, HEX.ciudadReal, 'hex.12-16', HEX.cordoba)
        expect(session.stagedBuild).toMatchObject({
            price: 12 + 1 + 1,
            loansNeeded: 3,
            incomeGained: 2 + 2,
            legal: true
        })
    })

    it('takes back any staged cube when it is pressed again', async () => {
        const session = await openSessionOn(chose(ActionSpace.Start))
        press(session, HEX.madridSouth, HEX.toledo)
        expect(session.unstageableHexes).toEqual([HEX.madridSouth, HEX.toledo])
        press(session, HEX.madridSouth)
        expect(session.stagedHexes).toEqual([HEX.toledo])
        press(session, HEX.toledo)
        expect(session.stagedHexes).toEqual([])
    })

    it('builds the staged set as one action and clears it', async () => {
        const session = await openSessionOn(chose(ActionSpace.Start))
        const apply = vi.spyOn(session, 'applyAction')
        press(session, HEX.madridSouth, HEX.toledo)
        await session.buildTrack()
        await settled(session)
        expect(apply).toHaveBeenCalledTimes(1)
        expect(session.gameState.track.map((cube) => cube.hexId)).toEqual([
            HEX.madridSouth,
            HEX.toledo
        ])
        expect(session.stagedHexes).toEqual([])
    })
})

describe('a staged set that cannot be built', () => {
    it('is not legal, so Build sends nothing, while the engine refuses it', async () => {
        const session = await openSessionOn(chose(ActionSpace.Start))
        const apply = vi.spyOn(session, 'applyAction')
        press(session, HEX.toledo, HEX.plainEastOfToledo)
        expect(session.stagedBuild?.legal).toBe(false)
        await session.buildTrack()
        expect(apply).not.toHaveBeenCalled()
    })

    it('rings no hex whose cube would take a seventeenth loan, and is not legal short of it', async () => {
        const table = edited(chose(ActionSpace.Start), (state) => {
            state.getPlayerState('dana').loans = 15
        })
        const session = await openSessionOn(table)
        press(session, HEX.madridSouth)
        expect(session.buildRings).toEqual([])
        press(session, HEX.toledo)
        expect(session.stagedBuild).toMatchObject({
            hexIds: [HEX.madridSouth],
            loansNeeded: 1,
            legal: false
        })
    })

    it('offers a Merge with fewer than two railways no ring, leaving Build nothing', async () => {
        const session = await openSessionOn(chose(ActionSpace.Merge, danaMayExpand()))
        expect(session.buildAction).toBe(ActionSpace.Merge)
        expect(session.buildRings).toEqual([])
        expect(session.stagedBuild?.legal).toBe(false)
    })
})

describe('purchasing', () => {
    it('offers every card the player may buy, Lisbon first, and rings their cities with each value', async () => {
        const session = await openSessionOn(chose(ActionSpace.Purchase))
        expect(session.buyableCards).toHaveLength(16)
        expect(session.buyableCards[0]).toEqual({
            cardId: 'card.lisbon',
            hexId: HEX.lisbon,
            name: 'Lisbon',
            value: 5
        })
        expect(session.boardPicks).toContainEqual({ hexId: HEX.porto, figure: 4 })
    })

    it('picks a card by its row or its ringed city, reads its figures, and buys it on Buy', async () => {
        const table = edited(withTrack(startTable(), { dana: [HEX.porto] }), (state) => {
            state.getPlayerState('dana').cash = 2
        })
        const session = await openSessionOn(chose(ActionSpace.Purchase, table))
        const apply = vi.spyOn(session, 'applyAction')
        await session.buy()
        expect(apply).not.toHaveBeenCalled()

        press(session, HEX.porto)
        expect(session.stagedPurchase).toEqual({
            cardId: 'card.porto',
            hexId: HEX.porto,
            name: 'Porto',
            value: 4,
            loansNeeded: 1,
            incomeGained: 4
        })
        session.pickCard('card.lisbon')
        flushSync()
        expect(session.stagedPurchase).toMatchObject({ cardId: 'card.lisbon', incomeGained: 0 })
        expect(session.cards.find((card) => card.selected)?.cardId).toBe('card.lisbon')

        await session.buy()
        await settled(session)
        expect(apply).toHaveBeenCalledTimes(1)
        expect(session.gameState.cards['card.lisbon']?.playerId).toBe('dana')
    })

    it('offers an insolvent player no card', async () => {
        const table = edited(chose(ActionSpace.Purchase), (state) => {
            state.getPlayerState('dana').loans = 16
        })
        const session = await openSessionOn(table)
        expect(session.buyableCards).toEqual([])
        expect(session.cards.some((card) => card.buyable)).toBe(false)
    })
})

describe('the Business Interests panel', () => {
    it('lists the sixteen cards by value then city, none buyable until the player purchases', async () => {
        const session = await openSessionOn(startTable())
        expect(session.cards.map((card) => `${card.value} ${card.name}`)).toEqual([
            '5 Lisbon',
            '4 Barcelona',
            '4 Bilbao',
            '4 Porto',
            '4 Sevilla',
            '4 Valencia',
            '3 A Coruña',
            '3 Alicante',
            '3 Cádiz',
            '3 Córdoba',
            '3 Granada',
            '3 Málaga',
            '3 Murcia',
            '3 Oviedo',
            '3 Valladolid',
            '3 Zaragoza'
        ])
        expect(session.cards.some((card) => card.buyable)).toBe(false)
    })

    it('shows a held card with its holder, then paid once its holder builds into its city', async () => {
        const held = edited(danaMayExpand(), (state) => {
            state.cards['card.cordoba'] = { playerId: 'dana', faceUp: true }
        })
        const session = await openSessionOn(chose(ActionSpace.Expand, held))
        expect(session.cards.find((card) => card.cardId === 'card.cordoba')).toMatchObject({
            holder: 'dana',
            status: 'held'
        })
        press(session, HEX.ciudadReal, 'hex.12-16', HEX.cordoba)
        await session.buildTrack()
        await settled(session)
        expect(session.cards.find((card) => card.cardId === 'card.cordoba')?.status).toBe('paid')
    })

    it('marks a card’s city on the map and clears it, sending nothing', async () => {
        const session = await openSessionOn(startTable())
        const apply = vi.spyOn(session, 'applyAction')
        session.highlightCity(HEX.porto)
        expect(session.highlightedHex).toBe(HEX.porto)
        session.highlightCity(undefined)
        expect(session.highlightedHex).toBeUndefined()
        expect(apply).not.toHaveBeenCalled()
    })
})

describe('the side column and players panel', () => {
    it('numbers the turn and rings the seat to act, a removed seat marked out', async () => {
        const table = edited(startTable(), (state) => {
            state.out.push('ann')
        })
        const session = await openSessionOn(table)
        expect(session.turnNumber).toBe(1)
        expect(session.statusSeats).toEqual([
            { playerId: 'dana', acting: true, out: false },
            { playerId: 'rhys', acting: false, out: false },
            { playerId: 'ann', acting: false, out: true },
            { playerId: 'tovah', acting: false, out: false }
        ])
        expect(session.actionRows.find((row) => row.space === ActionSpace.Expand)).toEqual({
            space: ActionSpace.Expand,
            playerIds: ['dana', 'rhys', 'tovah']
        })
    })

    it('shows each player’s card in seat order with the figures, the seat to act marked', async () => {
        const table = edited(startTable(), (state) => {
            state.getPlayerState('rhys').loans = 16
        })
        const session = await openSessionOn(table)
        expect(session.players.map((player) => player.playerId)).toEqual([
            'dana',
            'rhys',
            'ann',
            'tovah'
        ])
        expect(session.players[0]).toMatchObject({
            cash: 0,
            loans: 0,
            interest: 0,
            income: 0,
            cubes: 29,
            lastAction: ActionSpace.Expand,
            cards: [],
            toAct: true,
            out: false,
            insolvent: false
        })
        expect(session.players[1]).toMatchObject({ insolvent: true, interest: 25 })
    })
})

describe('the end panel', () => {
    // Dana's supply is down to nothing, so the turn she does nothing in ends the game.
    async function ended() {
        const supplyLeft = (table: PlayedTable) => hydrated(table).supplyOf('dana')
        const start = startTable()
        const hexes = IBERIAN_MAP.hexes
            .map((hex) => hex.id)
            .filter((hexId) => IBERIAN_MAP.kind(hexId) === 'plain')
            .slice(0, supplyLeft(start))
        const table = withTrack(start, { dana: hexes })
        expect(supplyLeft(table)).toBe(0)
        return openSessionOn(
            act(chose(ActionSpace.Purchase, table), { type: ActionType.BuyNothing })
        )
    }

    it('reads the ranking, the turn and the seven awards from the end of the game’s record', async () => {
        const session = await ended()
        expect(session.gameState.result).toBeDefined()
        expect(session.myStep).toBe(false)
        expect(session.undoShown).toBe(false)
        expect(session.endTurn).toBe(1)
        expect(session.endPlaces).toHaveLength(4)
        expect(
            session.endPlaces.filter((place) => place.winner).map((place) => place.playerId)
        ).toEqual(session.gameState.winningPlayerIds)
        expect(session.awards.map((award) => award.label)).toEqual([
            'Most income',
            'Most cash',
            'Longest run',
            'Most towns',
            'Most minor cities',
            'Most major cities',
            'Most Business Interests'
        ])
        expect(session.statusSeats.some((seat) => seat.acting)).toBe(false)
    })

    it('shows no ranking and no awards before the end', async () => {
        const session = await openSessionOn(startTable())
        expect(session.endPlaces).toEqual([])
        expect(session.awards).toEqual([])
        expect(session.endTurn).toBeUndefined()
    })
})

describe('the history', () => {
    it('groups the game’s actions by turn and seat, newest first, as play goes on', async () => {
        const session = await openSessionOn(startTable())
        expect(session.historyGroups).toEqual([])
        await session.chooseAction(ActionSpace.Purchase)
        await settled(session)
        session.pickCard('card.porto')
        flushSync()
        await session.buy()
        await settled(session)
        const [turn] = session.historyGroups
        expect(turn).toMatchObject({ round: 1, playerId: 'dana' })
        expect(turn.lines.map((line) => line.parts.join(' · '))).toEqual([
            'Dana chose Purchase',
            'Dana bought Porto · $4 · 1 loan',
            'Dana: income $0 · interest $1'
        ])
        expect(session.historyGroups[0].playerId).toBe('dana')
    })

    it('reads the line of the step on show in History View in the band', async () => {
        const purchased = act(chose(ActionSpace.Purchase), {
            type: ActionType.PurchaseInterest,
            cardId: 'card.porto'
        })
        const session = await openSessionOn(chose(ActionSpace.Start, purchased))
        expect(session.historyLine).toBeUndefined()
        const purchase = session.actions.find(
            (action) => action.type === ActionType.PurchaseInterest
        )
        await session.history.goToActionIndex(purchase?.index ?? 0, { exact: true })
        await settled(session)
        expect(session.isViewingHistory).toBe(true)
        expect(session.canAct).toBe(false)
        expect(session.historyLine).toBe('Dana bought Porto · $4 · 1 loan')
    })
})

describe('the pay-off step', () => {
    it('reads this turn’s income and interest with the money held, and pays off a loan', async () => {
        const session = await openSessionOn(chose(ActionSpace.Start))
        press(session, HEX.madridSouth, HEX.toledo)
        await session.buildTrack()
        await settled(session)
        expect(session.payOffOffer).toEqual({ income: 8, interest: 2, cash: 9, loans: 2, price: 6 })
        await session.payOffLoan()
        await settled(session)
        expect(session.gameState.getPlayerState('dana')).toMatchObject({ cash: 3, loans: 1 })
    })
})

describe('Undo', () => {
    it('is hidden while choosing an action', async () => {
        const session = await openSessionOn(startTable())
        expect(session.undoShown).toBe(false)
    })

    it('shows once an action is chosen and takes the choice back', async () => {
        const session = await openSessionOn(startTable())
        await session.chooseAction(ActionSpace.Start)
        await settled(session)
        expect(session.building).toBe(true)
        expect(session.undoShown).toBe(true)
        await session.undo()
        await settled(session)
        expect(session.choosingAction).toBe(true)
    })

    it('takes back the last staged cube locally, undoing no action, then the choice', async () => {
        const session = await openSessionOn(startTable())
        await session.chooseAction(ActionSpace.Start)
        await settled(session)
        press(session, HEX.madridSouth, HEX.toledo)
        const count = session.actions.length
        await session.undo()
        flushSync()
        expect(session.stagedHexes).toEqual([HEX.madridSouth])
        expect(session.actions).toHaveLength(count)
        await session.undo()
        flushSync()
        expect(session.stagedHexes).toEqual([])
        await session.undo()
        await settled(session)
        expect(session.choosingAction).toBe(true)
    })

    it('takes back a picked card before the choice', async () => {
        const session = await openSessionOn(startTable())
        await session.chooseAction(ActionSpace.Purchase)
        await settled(session)
        session.pickCard('card.porto')
        flushSync()
        expect(session.undoShown).toBe(true)
        await session.undo()
        flushSync()
        expect(session.stagedPurchase).toBeUndefined()
        expect(session.purchasing).toBe(true)
    })

    it('is hidden at the pay-off step, where income and interest have been paid', async () => {
        const session = await openSessionOn(chose(ActionSpace.Start))
        press(session, HEX.madridSouth, HEX.toledo)
        await session.buildTrack()
        await settled(session)
        expect(session.payingOff).toBe(true)
        expect(session.undoShown).toBe(false)
    })

    it('is hidden at the pay-off step of a hosted game too, the seat’s own account', async () => {
        const session = await openSessionAsViewer(chose(ActionSpace.Start), [])
        expect(session.game.hotseat).toBe(false)
        expect(session.myPlayerId).toBe('dana')
        expect(session.undoShown).toBe(true)
        press(session, HEX.madridSouth, HEX.toledo)
        await session.buildTrack()
        await settled(session)
        expect(session.payingOff).toBe(true)
        expect(session.undoShown).toBe(false)
    })

    it('is hidden on another seat’s turn', async () => {
        const rhysToAct = act(chose(ActionSpace.Merge), { type: ActionType.BuildNothing })
        const session = await openSessionAsViewer(rhysToAct, [])
        expect(session.actingPlayerId).toBe('rhys')
        expect(session.myStep).toBe(false)
        expect(session.undoShown).toBe(false)
        expect(session.actingStep).toBe('choosing an action')
    })
})

describe('a save in flight', () => {
    it('offers no control and no pick, and sends nothing more, until the save lands', async () => {
        const { session, release } = await openSessionHoldingSaves(chose(ActionSpace.Start))
        press(session, HEX.madridSouth, HEX.toledo)
        const building = session.buildTrack()
        await vi.waitFor(() => expect(session.busy).toBe(true))
        expect(session.myStep).toBe(true)
        expect(session.canAct).toBe(false)
        expect(session.boardPicks).toEqual([])
        expect(session.unstageableHexes).toEqual([])

        const apply = vi.spyOn(session, 'applyAction')
        await session.buildTrack()
        await session.buildNothing()
        session.pressHex(HEX.porto)
        expect(apply).not.toHaveBeenCalled()

        release()
        await building
        await settled(session)
        expect(session.canAct).toBe(true)
    })

    it('holds every step’s controls: choosing, purchasing and paying off', async () => {
        const { session, release } = await openSessionHoldingSaves(startTable())
        const choosing = session.chooseAction(ActionSpace.Purchase)
        await vi.waitFor(() => expect(session.busy).toBe(true))
        const apply = vi.spyOn(session, 'applyAction')
        await session.chooseAction(ActionSpace.Start)
        session.pickCard('card.porto')
        await session.buy()
        await session.buyNothing()
        await session.payOffLoan()
        await session.keepLoans()
        expect(apply).not.toHaveBeenCalled()
        release()
        await choosing
    })
})

describe('the board look', () => {
    it('starts on the classic board, and each toggle switches to the atlas and back and saves it', async () => {
        const session = await openSessionOn(startTable())
        const save = vi.spyOn(session.preferences, 'set')
        expect(session.boardLook).toBe('classic')
        session.toggleBoardLook()
        flushSync()
        expect(session.boardLook).toBe('atlas')
        expect(save).toHaveBeenLastCalledWith({ boardLook: 'atlas' })
        session.toggleBoardLook()
        flushSync()
        expect(session.boardLook).toBe('classic')
        expect(save).toHaveBeenLastCalledWith({ boardLook: 'classic' })
    })

    it('changes nothing in the game and switches while a save is in flight', async () => {
        const { session, release } = await openSessionHoldingSaves(startTable())
        const choosing = session.chooseAction(ActionSpace.Merge)
        await vi.waitFor(() => expect(session.busy).toBe(true))
        const apply = vi.spyOn(session, 'applyAction')
        const before = session.boardLook
        session.toggleBoardLook()
        flushSync()
        expect(session.boardLook).not.toBe(before)
        expect(apply).not.toHaveBeenCalled()
        release()
        await choosing
    })
})

describe('the cubes on the map', () => {
    it('lists each hex’s cubes in arrival order with the player’s staged cubes after them', async () => {
        const table = withTrack(startTable(), { rhys: [HEX.toledo] })
        const session = await openSessionOn(chose(ActionSpace.Start, table))
        press(session, HEX.toledo)
        expect(session.cubesByHex.get(HEX.toledo)).toEqual([
            { playerId: 'rhys', staged: false },
            { playerId: 'dana', staged: true }
        ])
    })

    it('keeps the picks and staged hexes in sight for the view, none while waiting', async () => {
        const session = await openSessionOn(chose(ActionSpace.Start))
        press(session, HEX.madridSouth)
        expect(session.pickHexes).toContain(HEX.madridSouth)
        expect(session.pickHexes).toContain(HEX.toledo)
        const viewer = await openSessionAsViewer(
            act(chose(ActionSpace.Merge), { type: ActionType.BuildNothing }),
            []
        )
        expect(viewer.pickHexes).toEqual([])
    })
})
