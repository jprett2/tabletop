import { describe, expect, it } from 'vitest'
import { ActionSource, assertExists, latestPlayerUndoTarget } from '@tabletop/common'
import { DALLAS, GALVESTON, type HexId } from '../components/map.js'
import { RailroadId } from '../components/railroads.js'
import { Decision } from '../components/rules.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { buildChoices } from '../model/expansion.js'
import { engine, holdings, openedTable, type Table } from '../testing/table.js'

const HOUSTON = 'houston'

function chooseTrack(table: Table, railroadId?: RailroadId) {
    return table.act(table.active, {
        type: ActionType.ChooseTrack,
        ...(railroadId ? { railroadId } : {})
    })
}

function build(table: Table, hexId: HexId) {
    return table.act(table.active, { type: ActionType.BuildTrack, hexId })
}

function firstChoice(table: Table): HexId {
    const decision = table.state.trackDecision
    assertExists(decision, 'A Track Decision is under way')
    const [hexId] = buildChoices(table.hydrated, decision.railroadId, decision.built.length)
    assertExists(hexId, 'The railroad has a hex to build')
    return hexId
}

function fund(table: Table, railroadId: RailroadId, treasury: number) {
    table.edit((state) => {
        state.railroad(railroadId).treasury = treasury
    })
}

describe('the Track Decision (Track Decision)', () => {
    it('moves the Track marker and builds for a railroad the player holds a certificate of', () => {
        const table = openedTable()
        const player = table.seat(0)
        chooseTrack(table, RailroadId.GHH)
        expect(table.state.decisions[Decision.Track]).toBe(1)
        expect(table.lastAction()).toMatchObject({
            type: ActionType.ChooseTrack,
            metadata: { marker: 1 }
        })
        expect(table.state.machineState).toBe(MachineState.BuildingTrack)
        expect(table.state.trackDecision).toEqual({ railroadId: RailroadId.GHH, built: [] })
        expect(table.active).toBe(player)
    })

    it('is refused for a railroad the player holds no certificate of (rulings: one railroad per Track Decision)', () => {
        const table = openedTable()
        expect(() => chooseTrack(table, RailroadId.KATY)).toThrow(
            'You hold no certificate of that railroad'
        )
    })

    it('is refused once its marker is in End', () => {
        const table = openedTable()
        table.edit((state) => {
            state.decisions[Decision.Track] = 5
        })
        expect(() => chooseTrack(table, RailroadId.GHH)).toThrow('The Track marker is in End')
    })

    it('may be taken with no railroad, only moving the marker (rulings: doing nothing)', () => {
        const table = openedTable()
        chooseTrack(table)
        expect(table.state.decisions[Decision.Track]).toBe(1)
        expect(table.state.trackDecision).toBeUndefined()
        expect(table.state.machineState).toBe(MachineState.ChoosingDecision)
        expect(table.active).toBe(table.seat(1))
    })

    it('builds one track per action, paid from the treasury, recording its cost and income change', () => {
        const table = openedTable()
        fund(table, RailroadId.GHH, 20)
        chooseTrack(table, RailroadId.GHH)
        build(table, HOUSTON)
        expect(table.lastAction()).toMatchObject({
            type: ActionType.BuildTrack,
            metadata: { railroadId: RailroadId.GHH, cost: 2, incomeGain: 2, incomeAfter: 5 }
        })
        const ghh = table.hydrated.railroad(RailroadId.GHH)
        expect(ghh.track).toEqual([GALVESTON, HOUSTON])
        expect(ghh.treasury).toBe(18)
        expect(table.state.trackDecision?.built).toEqual([HOUSTON])
        expect(table.state.machineState).toBe(MachineState.BuildingTrack)
    })

    it('costs $2 more for each railroad already in the hex', () => {
        const table = openedTable()
        fund(table, RailroadId.GHH, 20)
        table.edit((state) => {
            state.railroad(RailroadId.KATY).track.push(HOUSTON)
        })
        chooseTrack(table, RailroadId.GHH)
        build(table, HOUSTON)
        expect(table.lastAction()).toMatchObject({ metadata: { cost: 4 } })
        expect(table.hydrated.railroad(RailroadId.GHH).treasury).toBe(16)
    })

    it('is refused a hex off the frontier (rulings: connection)', () => {
        const table = openedTable()
        fund(table, RailroadId.GHH, 20)
        chooseTrack(table, RailroadId.GHH)
        expect(() => build(table, DALLAS)).toThrow(
            'New track must be next to the railroad’s own track'
        )
    })

    it('is refused a build the treasury cannot pay', () => {
        const table = openedTable()
        fund(table, RailroadId.GHH, 3)
        table.edit((state) => {
            state.railroad(RailroadId.KATY).track.push(HOUSTON)
        })
        chooseTrack(table, RailroadId.GHH)
        expect(() => build(table, HOUSTON)).toThrow('The treasury cannot pay $4')
    })

    it('ends by itself at three builds, recorded by CompleteTrack', () => {
        const table = openedTable()
        fund(table, RailroadId.GHH, 20)
        chooseTrack(table, RailroadId.GHH)
        const built = [0, 1, 2].map(() => {
            const hexId = firstChoice(table)
            build(table, hexId)
            return hexId
        })
        expect(table.lastAction()).toMatchObject({
            type: ActionType.CompleteTrack,
            source: ActionSource.System,
            metadata: { railroadId: RailroadId.GHH, built }
        })
        expect(table.state.trackDecision).toBeUndefined()
        expect(table.state.machineState).toBe(MachineState.ChoosingDecision)
        expect(table.active).toBe(table.seat(1))
    })

    it('is refused a fourth build', () => {
        const table = openedTable()
        fund(table, RailroadId.GHH, 20)
        chooseTrack(table, RailroadId.GHH)
        table.edit((state) => {
            const decision = state.trackDecision
            assertExists(decision, 'The Track Decision is under way')
            decision.built = ['first', 'second', 'third']
        })
        expect(() => build(table, HOUSTON)).toThrow('A Track Decision builds at most three track')
    })

    it('builds any number of track for the T&P (rulings: T&P track)', () => {
        const table = openedTable()
        const player = table.seat(0)
        table.edit((state) => {
            const tp = state.railroad(RailroadId.TP)
            tp.track = [DALLAS]
            tp.shares = holdings(player)
            tp.treasury = 20
        })
        chooseTrack(table, RailroadId.TP)
        for (let count = 0; count < 4; count++) build(table, firstChoice(table))
        expect(table.state.trackDecision?.built).toHaveLength(4)
        expect(table.state.machineState).toBe(MachineState.BuildingTrack)
        expect(table.active).toBe(player)
    })

    it('ends when the player chooses, recorded by EndTrack', () => {
        const table = openedTable()
        fund(table, RailroadId.GHH, 20)
        chooseTrack(table, RailroadId.GHH)
        build(table, HOUSTON)
        table.act(table.active, { type: ActionType.EndTrack })
        expect(table.lastAction()).toMatchObject({
            type: ActionType.EndTrack,
            metadata: { railroadId: RailroadId.GHH, built: [HOUSTON] }
        })
        expect(table.state.machineState).toBe(MachineState.ChoosingDecision)
        expect(table.active).toBe(table.seat(1))
    })

    it('ends by itself when the treasury cannot pay for the cheapest legal hex', () => {
        const table = openedTable()
        fund(table, RailroadId.GHH, 1)
        chooseTrack(table, RailroadId.GHH)
        expect(table.lastAction()).toMatchObject({
            type: ActionType.CompleteTrack,
            metadata: { railroadId: RailroadId.GHH, built: [] }
        })
        expect(table.active).toBe(table.seat(1))
    })

    it('lets the player undo a build within their own turn, but not once the next player acts', () => {
        const table = openedTable()
        const player = table.active
        fund(table, RailroadId.GHH, 20)
        chooseTrack(table, RailroadId.GHH)
        const beforeBuild = table.state
        build(table, HOUSTON)
        const undoable = latestPlayerUndoTarget(table.processed, player)
        expect(undoable).toMatchObject({ type: ActionType.BuildTrack, playerId: player })
        assertExists(undoable, 'The build can be undone')
        expect(engine.undoProcessedAction({ action: undoable, state: table.state })).toEqual(
            beforeBuild
        )
        table.act(player, { type: ActionType.EndTrack })
        expect(latestPlayerUndoTarget(table.processed, player)).toMatchObject({
            type: ActionType.EndTrack
        })
        chooseTrack(table)
        expect(latestPlayerUndoTarget(table.processed, player)).toBeUndefined()
    })
})
