import { describe, expect, it } from 'vitest'
import { ActionSource } from '@tabletop/common'
import { RailroadId } from '../maps/types.js'
import { SP_MAP } from '../maps/map.js'
import { RAILROAD_ORDER } from '../model/railroads.js'
import { firstRound } from '../testing/initialAuctions.js'
import { railroadData, type Table } from '../testing/table.js'
import { ActionType } from './actions.js'
import { MachineState } from './states.js'

// The SP building in the first round, its President Tovah. Without the GH&H's Galveston–Houston
// no other railroad's link touches the SP, so it has nothing to buy.
function spBuilding(treasury = 16): Table {
    const table = firstRound()
    table.setUp((state) => {
        state.links = state.links.filter((built) => built.linkId !== 'galveston~houston')
        railroadData(state, RailroadId.SP).treasury = treasury
    })
    table.play('tovah', { type: ActionType.SkipStep, railroadId: RailroadId.SP })
    return table
}

// The SP building with only the cubes given left: its other links are spread over the board, away
// from Beaumont and its neighbours, so Beaumont–Cleveland stays free to build.
function spBuildingWithCubes(cubes: number): Table {
    const table = firstRound()
    const spare = SP_MAP.links
        .map((candidate) => candidate.id)
        .filter((linkId) => !table.state.links.some((built) => built.linkId === linkId))
        .filter((linkId) => !SP_MAP.link(linkId).ends.some((end) => BEAUMONT_AREA.includes(end)))
        .slice(0, 14 - cubes)
    table.setUp((state) => {
        state.links.push(...spare.map((linkId) => ({ linkId, railroadId: RailroadId.SP })))
        railroadData(state, RailroadId.SP).treasury = 50
        state.auction = undefined
        state.operation = { railroadId: RailroadId.SP, built: 0, bought: 0 }
        state.machineState = MachineState.BuildingTrack
        state.activePlayerIds = ['tovah']
    })
    return table
}

const BEAUMONT_AREA = ['beaumont', 'cleveland']

function build(table: Table, linkId: string) {
    return table.play('tovah', { type: ActionType.BuildTrack, railroadId: RailroadId.SP, linkId })
}

describe('Build Track (rules interpretations: building costs $5, what a railroad reaches)', () => {
    it('builds a link touching the reach for $5 from the treasury, recording the cost and every railroad’s income', () => {
        const table = firstRound()
        table.play('tovah', { type: ActionType.SkipStep, railroadId: RailroadId.SP })
        expect(table.validActions('tovah')).toContain(ActionType.BuildTrack)
        const [built] = build(table, 'beaumont~cleveland')
        expect(built).toMatchObject({
            metadata: {
                cost: 5,
                incomes: [
                    { railroadId: RailroadId.SP, before: 5, after: 8 },
                    ...RAILROAD_ORDER.slice(1, 5).map((railroadId) => ({
                        railroadId,
                        before: 6,
                        after: 6
                    })),
                    { railroadId: RailroadId.GHH, before: 5, after: 5 }
                ],
                round: 1
            }
        })
        const state = table.hydrated
        expect(state.railroad(RailroadId.SP).treasury).toBe(11)
        expect(state.cubesLeft(RailroadId.SP)).toBe(13)
        expect(state.operation).toEqual({ railroadId: RailroadId.SP, built: 1, bought: 0 })
        expect(state.machineState).toBe(MachineState.BuildingTrack)
        expect(state.activePlayerIds).toEqual(['tovah'])
    })

    it('lowers the income of a railroad already in the city it builds into', () => {
        const table = firstRound()
        table.play('tovah', { type: ActionType.SkipStep, railroadId: RailroadId.SP })
        const [built] = build(table, 'beaumont~galveston')
        expect(built).toMatchObject({
            metadata: {
                incomes: [
                    { railroadId: RailroadId.SP, before: 5, after: 7 },
                    {},
                    {},
                    {},
                    {},
                    { railroadId: RailroadId.GHH, before: 5, after: 4 }
                ]
            }
        })
    })

    it('refuses a link that does not touch a city the railroad reaches', () => {
        const table = spBuilding()
        expect(() => build(table, 'paris~sherman')).toThrow()
        expect(() => build(table, 'cleveland~palestine')).toThrow()
        build(table, 'beaumont~cleveland')
        build(table, 'cleveland~palestine')
        expect(table.hydrated.operation?.built).toBe(2)
    })

    it('refuses a link another railroad owns, which can only be bought', () => {
        const table = firstRound()
        table.play('tovah', { type: ActionType.SkipStep, railroadId: RailroadId.SP })
        expect(() => build(table, 'galveston~houston')).toThrow()
        expect(() => build(table, 'beaumont~houston')).toThrow()
        build(table, 'beaumont~galveston')
        expect(table.hydrated.operation?.built).toBe(1)
    })

    it('refuses a build with less than $5 in the treasury', () => {
        const table = spBuilding(9)
        build(table, 'beaumont~cleveland')
        expect(() => build(table, 'beaumont~nacogdoches')).toThrow()
    })

    it('refuses a build with no track cube left', () => {
        const withCubes = spBuildingWithCubes(1)
        build(withCubes, 'beaumont~cleveland')
        expect(withCubes.hydrated.cubesLeft(RailroadId.SP)).toBe(0)

        const table = spBuildingWithCubes(0)
        expect(table.validActions('tovah')).not.toContain(ActionType.BuildTrack)
        expect(() => build(table, 'beaumont~cleveland')).toThrow()
    })

    it('refuses a fourth build in one operation', () => {
        const table = firstRound()
        table.play('tovah', { type: ActionType.SkipStep, railroadId: RailroadId.SP })
        build(table, 'beaumont~cleveland')
        build(table, 'beaumont~nacogdoches')
        build(table, 'beaumont~lake-charles')
        expect(table.hydrated.operation?.built).toBe(3)
        expect(table.validActions('tovah')).not.toContain(ActionType.BuildTrack)
        expect(() => build(table, 'cleveland~houston')).toThrow()
    })

    it('is for the operating President alone', () => {
        const table = spBuilding()
        expect(() =>
            table.play('dana', {
                type: ActionType.BuildTrack,
                railroadId: RailroadId.SP,
                linkId: 'beaumont~cleveland'
            })
        ).toThrow()
        expect(() =>
            table.play('tovah', {
                type: ActionType.BuildTrack,
                railroadId: RailroadId.TP,
                linkId: 'marshall~shreveport'
            })
        ).toThrow()
        build(table, 'beaumont~cleveland')
        expect(table.hydrated.linkOwner('beaumont~cleveland')).toBe(RailroadId.SP)
    })

    it('finishes without asking once nothing more can be built or bought', () => {
        const table = spBuilding(10)
        build(table, 'beaumont~cleveland')
        const processed = build(table, 'beaumont~nacogdoches')
        expect(processed.map((action) => [action.type, action.source])).toEqual([
            [ActionType.BuildTrack, ActionSource.User],
            [ActionType.FinishTrack, ActionSource.System]
        ])
        expect(table.state.machineState).toBe(MachineState.PayingDividends)
    })

    it('is passed over without asking when the railroad can neither build nor buy', () => {
        const table = firstRound()
        table.setUp((state) => {
            state.links = state.links.filter((built) => built.linkId !== 'galveston~houston')
            railroadData(state, RailroadId.SP).treasury = 4
        })
        const processed = table.play('tovah', {
            type: ActionType.SkipStep,
            railroadId: RailroadId.SP
        })
        expect(processed.map((action) => action.type)).toEqual([
            ActionType.SkipStep,
            ActionType.FinishTrack
        ])
        expect(table.state.machineState).toBe(MachineState.PayingDividends)
    })
})
