import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushSync } from 'svelte'
import {
    ActionSpace,
    ActionType,
    BALKAN_MAP,
    MachineState,
    buildPrice,
    buildSituation,
    legalNextHexes,
    type HexId
} from '@tabletop/balkan-railways'
import {
    HEX,
    act,
    disposeSessions,
    edited,
    hydrated,
    pathToNearestCity,
    openSessionAsViewer,
    openSessionHoldingSaves,
    openSessionOn,
    pathBetween,
    settled,
    startTable,
    withTrack,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import type { BalkanRailwaysGameSession } from './session.svelte.js'

afterEach(() => {
    disposeSessions()
    vi.restoreAllMocks()
})

async function press(session: BalkanRailwaysGameSession, ...hexIds: HexId[]) {
    for (const hexId of hexIds) {
        await session.pressHex(hexId)
        flushSync()
    }
}

function choices(session: BalkanRailwaysGameSession) {
    return Object.fromEntries(session.actionChoices.map((choice) => [choice.space, choice.enabled]))
}

// Dana has a railway from Trieste to Ljubljana and her locomotive on Start, so she may Expand.
function danaMayExpand(): PlayedTable {
    const table = withTrack(startTable(), { dana: [HEX.trieste, HEX.ljubljana] })
    return edited(table, (state) => {
        state.getPlayerState('dana').lastAction = ActionSpace.Start
        state.getPlayerState('dana').loans = 2
    })
}

describe('a four-seat hotseat game played through the session', () => {
    it('plays the first round: Dana starts, Rhys starts, Ann purchases and Tovah merges nothing', async () => {
        const session = await openSessionOn(startTable(4))
        expect(session.myStep).toBe(true)
        expect(session.canAct).toBe(true)
        expect(session.actingPlayerId).toBe('dana')

        await session.chooseAction(ActionSpace.Start)
        await settled(session)
        expect(session.buildAction).toBe(ActionSpace.Start)
        await press(session, HEX.trieste, HEX.ljubljana)
        await session.buildTrack()
        await settled(session)
        expect(session.payingOff).toBe(true)
        await session.keepLoans()
        await settled(session)

        expect(session.actingPlayerId).toBe('rhys')
        await session.chooseAction(ActionSpace.Start)
        await settled(session)
        await press(session, HEX.zagreb, HEX.sisak)
        await session.buildTrack()
        await settled(session)
        if (session.payingOff) {
            await session.keepLoans()
            await settled(session)
        }

        expect(session.actingPlayerId).toBe('ann')
        await session.chooseAction(ActionSpace.Purchase)
        await settled(session)
        await session.purchase('card.ljubljana')
        await settled(session)

        expect(session.actingPlayerId).toBe('tovah')
        await session.chooseAction(ActionSpace.Merge)
        await settled(session)
        expect(session.mergeStalled).toBe(true)
        await session.buildNothing()
        await settled(session)

        const state = session.gameState
        expect(state.machineState).toBe(MachineState.ChoosingAction)
        expect(state.currentRoundNumber()).toBe(2)
        expect(session.actingPlayerId).toBe('dana')
        expect(state.track.map((cube) => [cube.playerId, cube.hexId])).toEqual([
            ['dana', HEX.trieste],
            ['dana', HEX.ljubljana],
            ['rhys', HEX.zagreb],
            ['rhys', HEX.sisak]
        ])
        expect(state.cards['card.ljubljana']?.playerId).toBe('ann')
        expect(session.locomotiveBoxes).toEqual([
            { space: ActionSpace.Start, playerIds: ['dana', 'rhys'] },
            { space: ActionSpace.Expand, playerIds: [] },
            { space: ActionSpace.Merge, playerIds: ['tovah'] },
            { space: ActionSpace.Purchase, playerIds: ['ann'] }
        ])
    })
})

describe('choosing an action', () => {
    it('offers the four boxes with the one holding the player’s locomotive greyed', async () => {
        const session = await openSessionOn(startTable())
        expect(session.choosingAction).toBe(true)
        expect(choices(session)).toEqual({
            start: true,
            expand: false,
            merge: true,
            purchase: true
        })
    })

    it('sends nothing for the greyed box', async () => {
        const session = await openSessionOn(startTable())
        const apply = vi.spyOn(session, 'applyAction')
        await session.chooseAction(ActionSpace.Expand)
        expect(apply).not.toHaveBeenCalled()
    })
})

describe('the build rings', () => {
    it('rings a Start’s first cube in the cities and Approaches only, each with that cube’s price', async () => {
        const session = await openSessionOn(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Start })
        )
        const rings = new Map(session.buildRings.map((ring) => [ring.hexId, ring.step]))
        expect(rings.get(HEX.trieste)).toBe(3)
        expect(rings.get(HEX.approach)).toBe(0)
        expect(rings.has(HEX.plainLjubljanaZagreb)).toBe(false)
        expect([...rings.keys()].every((hexId) => BALKAN_MAP.isUrban(hexId))).toBe(true)
        const urbanCount = BALKAN_MAP.hexes.filter(
            (hex) => BALKAN_MAP.isUrban(hex.id) && hex.kind !== 'istanbul'
        ).length
        expect(rings.size).toBe(urbanCount)
    })

    it('rings every hex the engine offers next, each tagged with what that cube adds to the price', async () => {
        const session = await openSessionOn(
            act(danaMayExpand(), { type: ActionType.ChooseAction, space: ActionSpace.Expand })
        )
        await press(session, HEX.plainLjubljanaZagreb)
        const state = session.gameState
        const staged = [HEX.plainLjubljanaZagreb]
        const expected = legalNextHexes(
            buildSituation(state, 'dana'),
            ActionSpace.Expand,
            staged
        ).map((hexId) => ({
            hexId,
            step:
                buildPrice(BALKAN_MAP, state.track, [...staged, hexId]) -
                buildPrice(BALKAN_MAP, state.track, staged)
        }))
        expect(session.buildRings).toEqual(expected)
        expect(session.buildRings.find((ring) => ring.hexId === HEX.zagreb)?.step).toBe(4)
        expect(session.buildRings.find((ring) => ring.hexId === HEX.hillsBesideZagreb)?.step).toBe(
            5
        )
        expect(session.boardPicks).toEqual(
            expected.map((ring) => ({ hexId: ring.hexId, figure: ring.step }))
        )
    })

    it('never rings an Approach in an Expand', async () => {
        const nearApproach = withTrack(danaMayExpand(), { dana: [HEX.plainBesideApproach] })
        const session = await openSessionOn(
            act(nearApproach, { type: ActionType.ChooseAction, space: ActionSpace.Expand })
        )
        expect(session.buildRings.map((ring) => ring.hexId)).not.toContain(HEX.approach)
    })
})

describe('the staged build', () => {
    it('counts the cubes against the build limit with the running price, loans needed and income gained', async () => {
        const session = await openSessionOn(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Start })
        )
        await press(session, HEX.trieste, HEX.ljubljana)
        expect(session.stagedBuild).toMatchObject({
            action: ActionSpace.Start,
            hexIds: [HEX.trieste, HEX.ljubljana],
            limit: 3,
            price: 7,
            loansNeeded: 2,
            incomeGained: 5,
            loneApproach: false,
            legal: true,
            reason: undefined
        })
    })

    it('stages a lone Approach cube for $0 and clears every other ring', async () => {
        const session = await openSessionOn(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Start })
        )
        await press(session, HEX.approach)
        expect(session.buildRings).toEqual([])
        expect(session.stagedBuild).toMatchObject({
            hexIds: [HEX.approach],
            price: 0,
            loansNeeded: 0,
            incomeGained: 7,
            loneApproach: true,
            legal: true
        })
    })

    it('takes back the last staged cube when it is pressed again, and only the last', async () => {
        const session = await openSessionOn(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Start })
        )
        await press(session, HEX.trieste, HEX.ljubljana)
        await press(session, HEX.trieste)
        expect(session.stagedHexes).toEqual([HEX.trieste, HEX.ljubljana])
        await press(session, HEX.ljubljana)
        expect(session.stagedHexes).toEqual([HEX.trieste])
    })

    it('builds the staged set as one action and clears it', async () => {
        const session = await openSessionOn(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Start })
        )
        await press(session, HEX.trieste, HEX.ljubljana)
        await session.buildTrack()
        await settled(session)
        const built = session.actions.find((action) => action.type === ActionType.BuildTrack)
        expect(built).toMatchObject({ playerId: 'dana', hexes: [HEX.trieste, HEX.ljubljana] })
        expect(session.stagedHexes).toEqual([])
    })
})

describe('a staged set that cannot be built', () => {
    it('greys Build with "Needs two cities" for a Start reaching one city', async () => {
        const session = await openSessionOn(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Start })
        )
        await press(session, HEX.trieste)
        expect(session.stagedBuild).toMatchObject({ legal: false, reason: 'Needs two cities' })
        const apply = vi.spyOn(session, 'applyAction')
        await session.buildTrack()
        expect(apply).not.toHaveBeenCalled()
    })

    it('greys Build with "Needs a city" for an Expand reaching no new city', async () => {
        const session = await openSessionOn(
            act(danaMayExpand(), { type: ActionType.ChooseAction, space: ActionSpace.Expand })
        )
        await press(session, HEX.plainLjubljanaZagreb)
        expect(session.stagedBuild).toMatchObject({ legal: false, reason: 'Needs a city' })
    })

    it('greys Build with "Joins nothing" for a Merge touching one railway', async () => {
        const twoRailways = withTrack(danaMayExpand(), { dana: [HEX.plainEastOfZagreb] })
        const session = await openSessionOn(
            act(twoRailways, { type: ActionType.ChooseAction, space: ActionSpace.Merge })
        )
        expect(session.mergeStalled).toBe(false)
        await press(session, HEX.plainLjubljanaZagreb)
        expect(session.stagedBuild).toMatchObject({ legal: false, reason: 'Joins nothing' })
        await press(session, HEX.zagreb)
        expect(session.stagedBuild).toMatchObject({ legal: true, reason: undefined })
    })

    it('shows no rings and "Needs two railways" for a Merge with fewer than two railways, leaving Build nothing', async () => {
        const session = await openSessionOn(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Merge })
        )
        expect(session.mergeStalled).toBe(true)
        expect(session.buildRings).toEqual([])
        expect(session.boardPicks).toEqual([])
        expect(session.stagedBuild?.reason).toBe('Needs two railways')
        await session.buildNothing()
        await settled(session)
        expect(session.actions.some((action) => action.type === ActionType.BuildNothing)).toBe(true)
    })
})

describe('purchasing', () => {
    it('offers every card the player may buy, with its city and value, and rings the cities', async () => {
        const session = await openSessionOn(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Purchase })
        )
        expect(session.buyableCards).toHaveLength(19)
        expect(session.buyableCards[0]).toEqual({
            cardId: 'card.ljubljana',
            hexId: HEX.ljubljana,
            name: 'Ljubljana',
            value: 4
        })
        expect(session.boardPicks).toContainEqual({ hexId: HEX.ljubljana, figure: 4 })
        await session.pressHex(HEX.ljubljana)
        await settled(session)
        expect(session.gameState.cards['card.ljubljana']?.playerId).toBe('dana')
    })

    it('leaves out a card whose city is full without the player', async () => {
        const full = withTrack(startTable(), { rhys: [HEX.ljubljana], ann: [HEX.ljubljana] })
        const session = await openSessionOn(
            act(full, { type: ActionType.ChooseAction, space: ActionSpace.Purchase })
        )
        expect(session.buyableCards.map((card) => card.cardId)).not.toContain('card.ljubljana')
    })
})

describe('the cards panel', () => {
    it('lists all 19 cards with none buyable until the player purchases, then the buyable ones', async () => {
        const choosing = await openSessionOn(startTable())
        expect(choosing.cards).toHaveLength(19)
        expect(choosing.cards.filter((card) => card.buyable)).toEqual([])

        const full = withTrack(startTable(), { rhys: [HEX.ljubljana], ann: [HEX.ljubljana] })
        const session = await openSessionOn(
            act(full, { type: ActionType.ChooseAction, space: ActionSpace.Purchase })
        )
        const buyable = session.cards.filter((card) => card.buyable).map((card) => card.cardId)
        expect(buyable).toHaveLength(18)
        expect(buyable).not.toContain('card.ljubljana')
        expect(buyable.toSorted()).toEqual(
            session.buyableCards.map((card) => card.cardId).toSorted()
        )
    })

    it('shows a bought card with its holder, then paid once its holder builds into its city', async () => {
        const bought = act(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Purchase }),
            { type: ActionType.PurchaseInterest, cardId: 'card.ljubljana' }
        )
        const held = await openSessionOn(bought)
        expect(held.cards.find((card) => card.cardId === 'card.ljubljana')).toMatchObject({
            holder: 'dana',
            status: 'held'
        })
        const paid = edited(withTrack(bought, { dana: [HEX.ljubljana] }), (state) => {
            state.turnCardsFaceDown(['card.ljubljana'])
        })
        const session = await openSessionOn(paid)
        expect(session.cards.find((card) => card.cardId === 'card.ljubljana')?.status).toBe('paid')
    })

    it('marks a card’s city on the map and clears it, sending nothing', async () => {
        const session = await openSessionOn(startTable())
        const apply = vi.spyOn(session, 'applyAction')
        session.highlightCity(HEX.ljubljana)
        expect(session.highlightedHex).toBe(HEX.ljubljana)
        session.highlightCity(undefined)
        expect(session.highlightedHex).toBeUndefined()
        expect(apply).not.toHaveBeenCalled()
    })
})

describe('the players panel', () => {
    it('shows each player’s card in turn order, the seat to act marked', async () => {
        const session = await openSessionOn(startTable())
        expect(session.players.map((player) => [player.playerId, player.toAct])).toEqual([
            ['dana', true],
            ['rhys', false],
            ['ann', false],
            ['tovah', false]
        ])
        await session.chooseAction(ActionSpace.Purchase)
        await settled(session)
        await session.purchase('card.rijeka')
        await settled(session)
        expect(session.players[0]).toMatchObject({
            playerId: 'dana',
            lastAction: ActionSpace.Purchase,
            loans: 1,
            cards: [{ cardId: 'card.rijeka', status: 'held' }],
            toAct: false
        })
        expect(session.players[1].toAct).toBe(true)
    })
})

describe('the end panel', () => {
    // Dana's supply is down to nothing, so the turn she does nothing in ends the game.
    async function ended() {
        const supplyLeft = (table: PlayedTable) => hydrated(table).supplyOf('dana')
        const start = startTable()
        const hexes = BALKAN_MAP.hexes
            .map((hex) => hex.id)
            .filter((hexId) => BALKAN_MAP.kind(hexId) !== 'istanbul')
            .slice(0, supplyLeft(start))
        const table = withTrack(start, { dana: hexes })
        expect(supplyLeft(table)).toBe(0)
        const purchasing = act(table, {
            type: ActionType.ChooseAction,
            space: ActionSpace.Purchase
        })
        return openSessionOn(act(purchasing, { type: ActionType.BuyNothing }))
    }

    it('reads the ranking and the seven awards from the end of the game’s record', async () => {
        const session = await ended()
        expect(session.gameState.result).toBeDefined()
        expect(session.myStep).toBe(false)
        expect(session.undoShown).toBe(false)
        const end = session.actions.findLast((action) => action.type === ActionType.EndGame)
        expect(end).toBeDefined()
        expect(session.endPlaces.map((place) => place.playerId)).toHaveLength(4)
        expect(
            session.endPlaces.filter((place) => place.winner).map((place) => place.playerId)
        ).toEqual(session.gameState.winningPlayerIds)
        expect(session.awards.map((award) => award.label)).toEqual([
            'Most income',
            'Most cash',
            'Longest run',
            'Most Towns',
            'Most Minor Cities',
            'Most Major Cities',
            'Most Business Interests'
        ])
        expect(session.players.some((player) => player.toAct)).toBe(false)
    })

    it('shows no ranking and no awards before the end', async () => {
        const session = await openSessionOn(startTable())
        expect(session.endPlaces).toEqual([])
        expect(session.awards).toEqual([])
    })
})

describe('the history', () => {
    it('groups the game’s actions by round, newest first, as play goes on', async () => {
        const session = await openSessionOn(startTable())
        expect(session.historyRounds).toEqual([])
        await session.chooseAction(ActionSpace.Purchase)
        await settled(session)
        await session.purchase('card.rijeka')
        await settled(session)
        const [round] = session.historyRounds
        expect(round.round).toBe(1)
        expect(round.turns[0].lines.map((line) => line.parts.join(' · '))).toEqual([
            'Dana · Purchase · Rijeka $3',
            'Income $0 · interest $1'
        ])
    })

    it('reads the line of the step on show in History View in the band', async () => {
        const purchased = act(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Purchase }),
            { type: ActionType.PurchaseInterest, cardId: 'card.rijeka' }
        )
        const session = await openSessionOn(
            act(purchased, { type: ActionType.ChooseAction, space: ActionSpace.Start })
        )
        expect(session.historyLine).toBeUndefined()
        const purchase = session.actions.find(
            (action) => action.type === ActionType.PurchaseInterest
        )
        await session.history.goToActionIndex(purchase?.index ?? 0, { exact: true })
        await settled(session)
        expect(session.isViewingHistory).toBe(true)
        expect(session.historyLine).toBe('Dana · Purchase · Rijeka $3')
    })
})

describe('the pay-off step', () => {
    it('reads this turn’s income and interest with the money held, and pays off a loan', async () => {
        const session = await openSessionOn(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Start })
        )
        await press(session, HEX.trieste, HEX.ljubljana)
        await session.buildTrack()
        await settled(session)
        expect(session.payOffOffer).toEqual({ income: 5, interest: 2, cash: 6, loans: 2, price: 6 })
        await session.payOffLoan()
        await settled(session)
        expect(session.gameState.getPlayerState('dana')).toMatchObject({ cash: 0, loans: 1 })
    })
})

describe('the Orient Express route', () => {
    // Rhys's railway runs from an Approach to the city nearest it; Dana's runs from Trieste to the
    // hex before that city, and her Expand into it first joins Trieste to an Approach.
    function routeTable(extra: Record<string, readonly HexId[]> = {}) {
        const rhys = pathToNearestCity(HEX.approach)
        const city = rhys[rhys.length - 1]
        const table = edited(
            withTrack(startTable(), {
                rhys,
                dana: pathBetween(HEX.trieste, city).slice(0, -1),
                ...extra
            }),
            (state) => {
                state.getPlayerState('dana').lastAction = ActionSpace.Start
            }
        )
        const building = act(table, { type: ActionType.ChooseAction, space: ActionSpace.Expand })
        const joined = act(building, { type: ActionType.BuildTrack, hexes: [city] })
        expect(joined.state.machineState).toBe(MachineState.ChoosingOrientExpressRoute)
        return joined
    }

    function routeStep(extra: Record<string, readonly HexId[]> = {}) {
        return openSessionOn(routeTable(extra))
    }

    it('lets a press pick only a hex of a railway that may come next, in order', async () => {
        const session = await routeStep()
        const apply = vi.spyOn(session, 'applyAction')
        const [dana] = session.routeCandidates
        const rhysHex = pathToNearestCity(HEX.approach)[0]
        expect(session.pickHexes).toEqual(dana.hexIds)
        expect(session.pickHexes).not.toContain(rhysHex)
        await press(session, rhysHex)
        expect(session.routePicked).toEqual([])
        await press(session, dana.hexIds[0])
        expect(session.routePicked).toEqual([dana])
        expect(session.pickHexes).toContain(rhysHex)
        await press(session, rhysHex)
        expect(session.routeWhole).toBe(true)
        expect(session.pickHexes).toEqual([])
        expect(apply).not.toHaveBeenCalled()
    })

    it('offers a chooser where two railways that may come next share a hex, and picks from it', async () => {
        const session = await routeStep({ tovah: [HEX.trieste, HEX.ljubljana] })
        expect(session.routeCandidates.map((railway) => railway.playerId).toSorted()).toEqual([
            'dana',
            'tovah'
        ])
        await press(session, HEX.trieste)
        expect(session.routePicked).toEqual([])
        expect(session.routeChoice?.hexId).toBe(HEX.trieste)
        expect(session.routeChoice?.railways.map((railway) => railway.playerId).toSorted()).toEqual(
            ['dana', 'tovah']
        )
        const dana = session.routeChoice?.railways.find((railway) => railway.playerId === 'dana')
        expect(dana).toBeDefined()
        if (dana) session.chooseRouteRailway(dana)
        flushSync()
        expect(session.routeChoice).toBeUndefined()
        expect(session.routePicked.map((railway) => railway.playerId)).toEqual(['dana'])

        await press(session, HEX.trieste)
        expect(session.routeChoice).toBeUndefined()
    })

    it('closes the chooser without picking', async () => {
        const session = await routeStep({ tovah: [HEX.trieste, HEX.ljubljana] })
        await press(session, HEX.trieste)
        expect(session.routeChoice).toBeDefined()
        session.closeRouteChooser()
        flushSync()
        expect(session.routeChoice).toBeUndefined()
        expect(session.routePicked).toEqual([])
    })

    it('tags the claimer on their player card once the route is confirmed', async () => {
        const session = await routeStep()
        expect(session.players.some((player) => player.claimer)).toBe(false)
        await press(session, session.routeCandidates[0].hexIds[0])
        await press(session, session.routeCandidates[0].hexIds[0])
        await session.confirmRoute()
        await settled(session)
        expect(session.players.filter((player) => player.claimer).map((p) => p.playerId)).toEqual([
            'dana'
        ])
        expect(session.choosingRoute).toBe(false)
    })

    it('offers no pick and no chooser while the confirmed route saves', async () => {
        const { session, release } = await openSessionHoldingSaves(
            routeTable({ tovah: [HEX.trieste, HEX.ljubljana] })
        )
        await press(session, HEX.trieste)
        const dana = session.routeChoice?.railways.find((railway) => railway.playerId === 'dana')
        if (dana) session.chooseRouteRailway(dana)
        flushSync()
        await press(session, session.routeCandidates[0].hexIds[0])
        expect(session.routeWhole).toBe(true)
        const confirming = session.confirmRoute()
        await vi.waitFor(() => expect(session.busy).toBe(true))
        expect(session.pickHexes).toEqual([])
        expect(session.routeCandidatesByHex.size).toBe(0)
        const apply = vi.spyOn(session, 'applyAction')
        await session.confirmRoute()
        expect(apply).not.toHaveBeenCalled()
        release()
        await confirming
    })

    it('offers the railways that may come next, pick by pick, until the route is whole', async () => {
        const session = await routeStep()
        expect(session.choosingRoute).toBe(true)
        const [dana] = session.routeCandidates
        expect(session.routeCandidates.map((railway) => railway.playerId)).toEqual(['dana'])
        session.pickRailway(dana)
        flushSync()
        expect(session.routePicked).toEqual([dana])
        expect(session.routeWhole).toBe(false)
        const [rhys] = session.routeCandidates
        expect(rhys.playerId).toBe('rhys')
        session.pickRailway(rhys)
        flushSync()
        expect(session.routeWhole).toBe(true)
        expect(session.routeCandidates).toEqual([])
        expect(session.routeGains).toEqual([
            { playerId: 'dana', amount: 5 },
            { playerId: 'rhys', amount: 5 }
        ])
        expect(session.loanForgiven).toBe(true)
    })

    it('steps back one pick on Undo, sending nothing', async () => {
        const session = await routeStep()
        session.pickRailway(session.routeCandidates[0])
        flushSync()
        session.pickRailway(session.routeCandidates[0])
        flushSync()
        const actions = session.actions.length
        expect(session.undoShown).toBe(true)
        await session.undo()
        flushSync()
        expect(session.routePicked).toHaveLength(1)
        expect(session.actions).toHaveLength(actions)
    })

    it('confirms the whole route as one action', async () => {
        const session = await routeStep()
        session.pickRailway(session.routeCandidates[0])
        flushSync()
        session.pickRailway(session.routeCandidates[0])
        flushSync()
        await session.confirmRoute()
        await settled(session)
        expect(session.gameState.orientExpress?.playerId).toBe('dana')
    })
})

describe('Undo', () => {
    it('is hidden while choosing an action and while building with nothing staged', async () => {
        const session = await openSessionOn(startTable())
        expect(session.undoShown).toBe(false)
        await session.chooseAction(ActionSpace.Start)
        await settled(session)
        expect(session.undoShown).toBe(false)
    })

    it('shows with staged cubes and takes back the last one locally, undoing no action', async () => {
        const session = await openSessionOn(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Start })
        )
        await press(session, HEX.trieste, HEX.ljubljana)
        expect(session.undoShown).toBe(true)
        const actions = session.actions.length
        await session.undo()
        flushSync()
        expect(session.stagedHexes).toEqual([HEX.trieste])
        expect(session.actions).toHaveLength(actions)
    })

    it('shows at the pay-off step and takes back the build', async () => {
        const session = await openSessionOn(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Start })
        )
        await press(session, HEX.trieste, HEX.ljubljana)
        await session.buildTrack()
        await settled(session)
        expect(session.undoShown).toBe(true)
        await session.undo()
        await settled(session)
        expect(session.gameState.machineState).toBe(MachineState.Building)
        expect(session.gameState.track).toEqual([])
    })

    it('shows at the pay-off step of a hosted game, the seat’s own account, and takes back the build', async () => {
        const session = await openSessionAsViewer(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Start }),
            []
        )
        expect(session.game.hotseat).toBe(false)
        expect(session.myPlayerId).toBe('dana')
        await press(session, HEX.trieste, HEX.ljubljana)
        await session.buildTrack()
        await settled(session)
        expect(session.payingOff).toBe(true)
        expect(session.undoShown).toBe(true)
        await session.undo()
        await settled(session)
        expect(session.gameState.machineState).toBe(MachineState.Building)
        expect(session.gameState.track).toEqual([])
    })

    it('is hidden on another seat’s turn', async () => {
        const rhysToAct = act(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Merge }),
            { type: ActionType.BuildNothing }
        )
        const session = await openSessionAsViewer(rhysToAct, [])
        expect(session.actingPlayerId).toBe('rhys')
        expect(session.myStep).toBe(false)
        expect(session.undoShown).toBe(false)
        expect(session.actingStep).toBe('Choose an action')
    })
})

describe('a save in flight', () => {
    it('offers no control and no pick, and sends nothing more, until the save lands', async () => {
        const { session, release } = await openSessionHoldingSaves(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Start })
        )
        await press(session, HEX.trieste, HEX.ljubljana)
        const building = session.buildTrack()
        await vi.waitFor(() => expect(session.busy).toBe(true))
        expect(session.myStep).toBe(true)
        expect(session.canAct).toBe(false)
        expect(session.boardPicks).toEqual([])
        expect(session.unstageableHex).toBeUndefined()

        const apply = vi.spyOn(session, 'applyAction')
        await session.buildTrack()
        await session.buildNothing()
        await session.pressHex(HEX.zagreb)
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
        await session.purchase('card.ljubljana')
        await session.purchaseNothing()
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
        const table = withTrack(startTable(), { rhys: [HEX.ljubljana] })
        const session = await openSessionOn(
            act(table, { type: ActionType.ChooseAction, space: ActionSpace.Start })
        )
        await press(session, HEX.ljubljana)
        expect(session.cubesByHex.get(HEX.ljubljana)).toEqual([
            { playerId: 'rhys', staged: false },
            { playerId: 'dana', staged: true }
        ])
    })

    it('leaves a removed player’s locomotive off the action boxes', async () => {
        const table = edited(startTable(), (state) => {
            state.out.push('ann')
        })
        const session = await openSessionOn(table)
        expect(session.locomotiveBoxes.find((box) => box.space === ActionSpace.Expand)).toEqual({
            space: ActionSpace.Expand,
            playerIds: ['dana', 'rhys', 'tovah']
        })
    })
})
