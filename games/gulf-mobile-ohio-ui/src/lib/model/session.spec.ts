import { flushSync } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import type { GulfMobileOhioGameSession } from './session.svelte.js'
import {
    ActionType,
    buildLimits,
    legalPlacements,
    railroadsIn,
    type HexId
} from '@tabletop/gulf-mobile-ohio'
import {
    act,
    actAll,
    disposeSessions,
    hydrated,
    openSessionHoldingSaves,
    openSessionOn,
    othersDropOut,
    startTable,
    useLargeBoard,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'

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
