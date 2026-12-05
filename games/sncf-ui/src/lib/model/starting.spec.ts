import { flushSync } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import { assertExists } from '@tabletop/common'
import {
    ActionType,
    boardMap,
    buildableRailroads,
    railroadsIn,
    startCities,
    startableRailroads
} from '@tabletop/sncf'
import { GERMANY_FIXTURE_PURPLE_HEXES } from '@tabletop/sncf/testing'
import {
    act,
    disposeSessions,
    hydrated,
    openSeatView,
    openSessionHoldingSaves,
    openSessionOn,
    startTable,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import type { SncfGameSession } from './session.svelte.js'

afterEach(() => disposeSessions())

async function settled(session: SncfGameSession) {
    flushSync()
    await session.waitForVisibleTransitionSettled()
    flushSync()
}

const germany = boardMap('map.de')

// The hexes of the cities a railroad may start in now, in the map's order.
function startHexes(table: PlayedTable): string[] {
    return startCities(germany, hydrated(table).track).map((cityId) => germany.cityHexId(cityId))
}

// Dana's opening start: Green in the first purple city, so later turns can start and build.
function afterOpeningStart(): PlayedTable {
    const start = startTable(4, 'map.de')
    const hexId = GERMANY_FIXTURE_PURPLE_HEXES[0]
    assertExists(hexId, 'The fixture Germany has purple cities')
    const city = germany.cityIn(hexId)
    assertExists(city, 'A purple city in that hex')
    return act(start, {
        type: ActionType.StartRailroad,
        railroadId: 'railroad.green',
        cityId: city.id
    })
}

describe('starting a railroad on Germany', () => {
    it('offers only the Start group on the Locomotive’s first turn: every railroad to start, nothing to build or sell', async () => {
        const start = startTable(4, 'map.de')
        const dana = await openSessionOn(start)
        expect(dana.myPlayerId).toBe('dana')
        expect(dana.startChoices).toEqual(startableRailroads(hydrated(start)))
        expect(dana.startChoices).toHaveLength(6)
        expect(dana.buildChoices).toEqual([])
        expect(dana.sellChoices).toEqual([])
        expect(dana.choicePrompt).toBe('Start a railroad')
        expect(dana.picks).toEqual([])
        expect(dana.undoShown).toBe(false)
    })

    it('rings every city the picked railroad may start in, and starts it in the city pressed', async () => {
        const start = startTable(4, 'map.de')
        const dana = await openSessionOn(start)
        dana.pickStart('railroad.green')
        flushSync()
        expect(dana.startPick).toBe('railroad.green')
        expect(dana.starting).toBe(true)
        expect(dana.picking).toBe(true)
        expect(dana.picks).toEqual(startHexes(start))
        expect(dana.picks.length).toBeGreaterThan(0)
        // While a railroad is picked, nothing else is offered and Undo takes the pick back.
        expect(dana.startChoices).toHaveLength(6)
        expect(dana.buildChoices).toEqual([])
        expect(dana.railroadRows.some((row) => row.buildable)).toBe(false)
        expect(dana.undoShown).toBe(true)

        const hexId = dana.picks[0]
        assertExists(hexId, 'A city to start in')
        await dana.pressPick(hexId)
        await settled(dana)
        expect(railroadsIn(dana.gameState.track, hexId)).toEqual(['railroad.green'])
        expect(dana.actions.at(-1)?.type).toBe(ActionType.StartRailroad)
        expect(dana.myPlayerId).toBe('rhys')
        expect(dana.startPick).toBeUndefined()
        expect(dana.picks).toEqual([])
    })

    it('takes the pick back with Undo, sending nothing', async () => {
        const dana = await openSessionOn(startTable(4, 'map.de'))
        dana.pickStart('railroad.yellow')
        flushSync()
        expect(dana.undoShown).toBe(true)
        await dana.takeBack()
        flushSync()
        expect(dana.startPick).toBeUndefined()
        expect(dana.picks).toEqual([])
        expect(dana.undoShown).toBe(false)
        expect(dana.actions).toEqual([])
        expect(dana.choicePrompt).toBe('Start a railroad')
    })

    it('refuses a railroad that may not start and a hex that is not ringed', async () => {
        const table = afterOpeningStart()
        const rhys = await openSessionOn(table)
        rhys.pickStart('railroad.green')
        flushSync()
        expect(rhys.startPick).toBeUndefined()
        rhys.pickStart('railroad.red')
        flushSync()
        const unringed = germany.cities
            .map((city) => city.hexId)
            .find((hexId) => !rhys.picks.includes(hexId))
        assertExists(unringed, 'A city too near the green track')
        await rhys.pressPick(unringed)
        await settled(rhys)
        expect(rhys.actions).toHaveLength(table.actions.length)
        expect(railroadsIn(rhys.gameState.track, unringed)).not.toContain('railroad.red')
    })

    it('offers Start beside Build and Sell one on a later turn, with the Germany prompt', async () => {
        const table = afterOpeningStart()
        const rhys = await openSessionOn(table)
        expect(rhys.myPlayerId).toBe('rhys')
        expect(rhys.startChoices).toEqual([
            'railroad.red',
            'railroad.blue',
            'railroad.yellow',
            'railroad.purple',
            'railroad.black'
        ])
        expect(rhys.buildChoices).toEqual(buildableRailroads(germany, hydrated(table)))
        expect(rhys.buildChoices).toEqual(['railroad.green'])
        expect(rhys.sellChoices.length).toBeGreaterThan(0)
        expect(rhys.choicePrompt).toBe('Start a railroad, Build, or Sell and buy')
    })

    it('keeps one seat’s pick off the next seat’s turn in a hotseat game', async () => {
        const dana = await openSessionOn(startTable(4, 'map.de'))
        dana.pickStart('railroad.green')
        flushSync()
        const hexId = dana.picks[0]
        assertExists(hexId, 'A city to start in')
        await dana.pressPick(hexId)
        await settled(dana)
        expect(dana.myPlayerId).toBe('rhys')
        expect(dana.startChoices).not.toContain('railroad.green')
        expect(dana.startPick).toBeUndefined()
        expect(dana.choicePrompt).toBe('Start a railroad, Build, or Sell and buy')
    })

    it('offers a seat that is not acting no Start, on its own projected view', async () => {
        const rhys = await openSeatView(startTable(4, 'map.de'), 'rhys')
        expect(rhys.startChoices).toEqual([])
        rhys.pickStart('railroad.green')
        flushSync()
        expect(rhys.startPick).toBeUndefined()
        expect(rhys.picks).toEqual([])
    })

    it('drops the rings and sends nothing more while the start saves', async () => {
        const { session: dana, release } = await openSessionHoldingSaves(startTable(4, 'map.de'))
        dana.pickStart('railroad.green')
        flushSync()
        const [first, second] = dana.picks
        assertExists(first, 'A city to start in')
        assertExists(second, 'A second city')
        const sent = dana.pressPick(first)
        flushSync()
        expect(dana.busy).toBe(true)
        expect(dana.picks).toEqual([])
        await dana.pressPick(second)
        release()
        await sent
        await settled(dana)
        expect(
            dana.actions.filter((action) => action.type === ActionType.StartRailroad)
        ).toHaveLength(1)
        expect(railroadsIn(dana.gameState.track, second)).toEqual([])
    })

    it('never offers Start on France', async () => {
        const dana = await openSessionOn(startTable(4))
        expect(dana.startChoices).toEqual([])
        expect(dana.choicePrompt).toBe('Build, or Sell and buy')
        dana.pickStart('railroad.green')
        flushSync()
        expect(dana.startPick).toBeUndefined()
    })

    it('counts the purple cities filled in the status line', async () => {
        const dana = await openSessionOn(startTable(4, 'map.de'))
        const purple = GERMANY_FIXTURE_PURPLE_HEXES.length
        expect(dana.statusLine).toBe(`Round 1 · Purple cities 0 of ${purple}`)
        const rhys = await openSessionOn(afterOpeningStart())
        expect(rhys.statusLine).toBe(`Round 1 · Purple cities 1 of ${purple}`)
    })
})
