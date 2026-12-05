import { flushSync } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import { assertExists } from '@tabletop/common'
import { ActionType, RAILROAD_IDS, boardMap, buildableRailroads, trackCount } from '@tabletop/sncf'
import {
    act,
    disposeSessions,
    edited,
    hydrated,
    onTheClock,
    openSeatView,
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

// The rows' figures as the panel shows them.
function figures(session: SncfGameSession) {
    return session.railroadRows.map(({ railroadId, points, box, onMap }) => ({
        railroadId,
        points,
        box,
        onMap
    }))
}

// The figures the whole state holds for each railroad.
function stateFigures(table: PlayedTable) {
    const state = hydrated(table)
    return RAILROAD_IDS.map((railroadId) => ({
        railroadId,
        points: state.points[railroadId],
        box: state.boxes[railroadId],
        onMap: trackCount(state.track, railroadId)
    }))
}

describe('the Railroads panel and the points track', () => {
    it('lists each railroad with its points, box and cubes on the map; the ones the player may build gold, the one being built in ink', async () => {
        const start = startTable(4)
        const dana = await openSessionOn(start)
        expect(figures(dana)).toEqual(stateFigures(start))
        const state = hydrated(start)
        const buildable = buildableRailroads(boardMap(state.mapId), state)
        expect(
            dana.railroadRows.filter((row) => row.buildable).map((row) => row.railroadId)
        ).toEqual(buildable)
        expect(dana.railroadRows.some((row) => row.building)).toBe(false)

        const [railroadId] = buildable
        assertExists(railroadId, 'Dana may build')
        await dana.chooseBuild(railroadId)
        await settled(dana)
        expect(dana.railroadRows.filter((row) => row.buildable)).toEqual([])
        expect(
            dana.railroadRows.filter((row) => row.building).map((row) => row.railroadId)
        ).toEqual([railroadId])
    })

    it('updates the counts after every action, another seat’s trade included, on a waiting seat’s own view', async () => {
        let table = startTable(4)
        const state = hydrated(table)
        const [railroadId] = buildableRailroads(boardMap(state.mapId), state)
        assertExists(railroadId, 'Dana may build')
        table = act(table, { type: ActionType.ChooseBuild, railroadId })
        const [hexId] = (await openSessionOn(table)).legalHexes
        assertExists(hexId, 'A hex to enter')
        const steps: PlayedTable[] = [act(table, { type: ActionType.BuildTrack, hexId })]
        let last = steps[0]
        if (last.state.machineState === 'Building') {
            last = act(last, { type: ActionType.EndBuild })
            steps.push(last)
        }
        expect(onTheClock(last)).toBe('rhys')
        const rhys = hydrated(last).getPlayerState('rhys')
        const sold = RAILROAD_IDS.find((id) => rhys.sharesOf(id) > 0)
        assertExists(sold, 'Rhys holds a share')
        const afterSale = act(last, { type: ActionType.SellShare, railroadId: sold })
        const bought = RAILROAD_IDS.find((id) => id !== sold && afterSale.state.boxes[id] > 1)
        assertExists(bought, 'A box holds two')
        steps.push(
            afterSale,
            act(afterSale, { type: ActionType.BuyShares, railroadId: bought, count: 2 })
        )

        for (const step of steps) {
            const ann = await openSeatView(step, 'ann')
            expect(figures(ann)).toEqual(stateFigures(step))
            // Gold only on Ann's own turn, once the trade has ended Rhys's.
            expect(ann.railroadRows.some((row) => row.buildable)).toBe(onTheClock(step) === 'ann')
        }
        const beforeTrade = await openSeatView(last, 'ann')
        const afterTrade = await openSeatView(steps[steps.length - 1], 'ann')
        const boxOf = (session: SncfGameSession, id: string) =>
            session.railroadRows.find((row) => row.railroadId === id)?.box
        expect(boxOf(afterTrade, sold)).toBe((boxOf(beforeTrade, sold) ?? 0) + 1)
        expect(boxOf(afterTrade, bought)).toBe((boxOf(beforeTrade, bought) ?? 0) - 2)
    })

    it('runs the points track from 0 to 30, further once a railroad passes 30, each railroad on the cell of its points', async () => {
        const table = edited(startTable(4), (state) => {
            state.points['railroad.red'] = 7
            state.points['railroad.blue'] = 7
            state.points['railroad.black'] = 33
        })
        const session = await openSessionOn(table)
        expect(session.pointsCells.map((cell) => cell.value)).toEqual(
            Array.from({ length: 34 }, (_, value) => value)
        )
        expect(session.pointsCells[7]?.railroadIds).toEqual(['railroad.red', 'railroad.blue'])
        expect(session.pointsCells[33]?.railroadIds).toEqual(['railroad.black'])
        expect(session.pointsCells[0]?.railroadIds).toEqual([
            'railroad.green',
            'railroad.yellow',
            'railroad.purple'
        ])
        const plain = await openSessionOn(startTable(4))
        expect(plain.pointsCells).toHaveLength(31)
    })
})
