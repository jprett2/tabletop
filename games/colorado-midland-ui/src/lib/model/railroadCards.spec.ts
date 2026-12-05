import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushSync } from 'svelte'
import { GameSession } from '@tabletop/frontend-components'
import { ActionType, coloradoBoard, trackCount } from '@tabletop/colorado-midland'
import { grownTrack } from '@tabletop/colorado-midland/testing'
import {
    act,
    disposeSessions,
    edited,
    hydrated,
    openSessionHoldingSaves,
    openSessionOn,
    seatId,
    setUpTable,
    startTable,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import type { ColoradoMidlandGameSession, RailroadCardView } from './session.svelte.js'

afterEach(() => {
    disposeSessions()
    vi.restoreAllMocks()
})

const board = coloradoBoard()

async function settled(session: ColoradoMidlandGameSession) {
    flushSync()
    await session.waitForVisibleTransitionSettled()
    flushSync()
}

function card(session: ColoradoMidlandGameSession, railroadId: string): RailroadCardView {
    const found = session.railroadCards.find((view) => view.railroadId === railroadId)
    if (!found) throw Error(`No card for ${railroadId}`)
    return found
}

// Blue has one cube left, and Dana is building.
function lastCubeTable(): PlayedTable {
    const table = setUpTable()
    const grown = grownTrack(board, hydrated(table), 'railroad.blue', 30)
    return act(
        edited(table, (state) => {
            state.track = grown
        }),
        { type: ActionType.Build }
    )
}

describe('the railroad cards', () => {
    it('shows a card a colour group, in the groups’ order: the first railroad started with its cubes left, the rest unused', async () => {
        const session = await openSessionOn(setUpTable())
        expect(session.railroadCards.map((view) => view.railroadId)).toEqual([
            'railroad.purple',
            'railroad.blue',
            'railroad.yellow',
            'railroad.green',
            'railroad.red',
            'railroad.brown'
        ])
        expect(card(session, 'railroad.blue')).toMatchObject({
            status: 'started',
            cubesLeft: 31,
            groups: ['railroad.blue'],
            partOf: undefined
        })
        for (const railroadId of ['railroad.purple', 'railroad.red']) {
            expect(card(session, railroadId)).toMatchObject({
                status: 'unused',
                cubesLeft: undefined,
                groups: [],
                partOf: undefined
            })
        }
    })

    it('shows a large railroad’s groups and its cubes left over them all, and a group taken over as part of it', async () => {
        const table = edited(setUpTable(), (state) => {
            state.railroads = [{ id: 'railroad.blue', groups: ['railroad.blue', 'railroad.green'] }]
        })
        const session = await openSessionOn(table)
        const onBoard = trackCount(table.state.track, 'railroad.blue')
        expect(card(session, 'railroad.blue')).toMatchObject({
            status: 'started',
            groups: ['railroad.blue', 'railroad.green'],
            cubesLeft: 64 - onBoard
        })
        expect(card(session, 'railroad.green')).toMatchObject({
            status: 'part',
            cubesLeft: undefined,
            partOf: 'railroad.blue'
        })
    })

    it('marks the six cards pickable while the First Player chooses the first railroad, and a press chooses it', async () => {
        const apply = vi.spyOn(GameSession.prototype, 'applyAction').mockResolvedValue()
        const session = await openSessionOn(startTable())
        expect(session.railroadCards.every((view) => view.pickable)).toBe(true)
        await session.chooseRailroadCard('railroad.red')
        expect(apply).toHaveBeenCalledOnce()
        expect(apply.mock.calls[0][0]).toMatchObject({
            type: ActionType.ChooseFirstRailroad,
            playerId: seatId('Dana'),
            railroadId: 'railroad.red'
        })
    })

    it('marks only the unused groups pickable while a railroad is being started, and none once one is chosen', async () => {
        const session = await openSessionOn(setUpTable())
        expect(session.railroadCards.some((view) => view.pickable)).toBe(false)
        session.chooseStart()
        flushSync()
        expect(
            session.railroadCards.filter((view) => view.pickable).map((view) => view.railroadId)
        ).toEqual([
            'railroad.purple',
            'railroad.yellow',
            'railroad.green',
            'railroad.red',
            'railroad.brown'
        ])
        await session.chooseRailroadCard('railroad.red')
        flushSync()
        expect(session.stagedGroup).toBe('railroad.red')
        expect(session.railroadCards.some((view) => view.pickable)).toBe(false)
    })

    it('marks the railroad that placed its last cube, and the groups it may take over pickable', async () => {
        const session = await openSessionOn(lastCubeTable())
        const [ring] = session.buildRings
        await session.buildTrack(ring.hexId)
        await settled(session)
        expect(card(session, 'railroad.blue')).toMatchObject({
            cubesLeft: 0,
            ranOut: true,
            pickable: false
        })
        expect(
            session.railroadCards.filter((view) => view.pickable).map((view) => view.railroadId)
        ).toEqual([
            'railroad.purple',
            'railroad.yellow',
            'railroad.green',
            'railroad.red',
            'railroad.brown'
        ])
        await session.chooseRailroadCard('railroad.green')
        await settled(session)
        expect(card(session, 'railroad.green')).toMatchObject({
            status: 'part',
            partOf: 'railroad.blue'
        })
        expect(card(session, 'railroad.blue').ranOut).toBe(false)
    })

    it('marks nothing pickable while a save is in flight', async () => {
        const { session, release } = await openSessionHoldingSaves(lastCubeTable())
        const [ring] = session.buildRings
        void session.buildTrack(ring.hexId)
        await vi.waitFor(() => {
            flushSync()
            expect(session.takeover?.railroadId).toBe('railroad.blue')
        })
        expect(session.busy).toBe(true)
        expect(card(session, 'railroad.blue').ranOut).toBe(true)
        expect(session.railroadCards.some((view) => view.pickable)).toBe(false)
        release()
    })
})

describe('victory points', () => {
    it('shows each seat’s true total, past 40 and past 60', async () => {
        const table = edited(setUpTable(), (state) => {
            state.getPlayerState(seatId('Dana')).vp = 47
            state.getPlayerState(seatId('Rhys')).vp = 63
        })
        const session = await openSessionOn(table)
        expect(session.vpOf(seatId('Dana'))).toBe(47)
        expect(session.vpOf(seatId('Rhys'))).toBe(63)
        expect(session.vpOf(seatId('Ann'))).toBe(0)
    })
})
