import { ActionSource } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import type { HexId } from '../data/hexes.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedSncfGameState } from '../model/gameState.js'
import {
    AUBE_HEX,
    DOLE_HEX,
    EURE_HEX,
    FIXTURE_MARSEILLE_HEX,
    FIXTURE_PARIS_HEX
} from '../testing/fixtureMap.js'
import {
    buildState,
    offeredTo,
    runAction,
    runActions,
    type StateRecipe
} from '../testing/fixtures.js'
import { cubeAccountingErrors } from '../testing/invariants.js'
import { HydratedBuildTrack } from './buildTrack.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

const SUBURB_1: HexId = 'hex.fr.2-2'
const SUBURB_4: HexId = 'hex.fr.2-6'

// Blue starts in the first suburb. Dana, whose turn it is, holds no blue.
function blueFromSuburb1(recipe: StateRecipe = {}) {
    return buildState({
        track: { [SUBURB_1]: ['railroad.blue'] },
        shares: { dana: { 'railroad.red': 8 }, rhys: { 'railroad.green': 8 } },
        ...recipe
    })
}

const chooseBlue = { type: ActionType.ChooseBuild, playerId: 'dana', railroadId: 'railroad.blue' }

function verdictIn(state: HydratedSncfGameState, hexId: HexId) {
    return new HydratedBuildTrack({
        id: 'a',
        gameId: state.gameId,
        source: ActionSource.User,
        ...buildIn(hexId)
    }).verdict(state)
}

function buildIn(hexId: HexId): { type: ActionType.BuildTrack; playerId: string; hexId: HexId } {
    return { type: ActionType.BuildTrack, playerId: 'dana', hexId }
}

describe('Build Railroad Track', () => {
    it('lets a seat pick any railroad that can place a track, holding no share of it (rules-interpretations: Connection)', () => {
        const state = blueFromSuburb1()
        expect(offeredTo(state, 'dana')).toContain(ActionType.ChooseBuild)
        const { after } = runAction(state, chooseBlue)
        expect(after.machineState).toBe(MachineState.Building)
        expect(after.building).toEqual({ railroadId: 'railroad.blue', placed: 0 })
    })

    it('refuses to pick a railroad that cannot place a track (rules-interpretations: Picking a railroad)', () => {
        const state = blueFromSuburb1()
        expect(() => runAction(state, { ...chooseBlue, railroadId: 'railroad.purple' })).toThrow()
        const emptyBox = blueFromSuburb1({ boxes: { 'railroad.blue': 0 } })
        expect(() => runAction(emptyBox, chooseBlue)).toThrow()
        expect(offeredTo(emptyBox, 'dana')).not.toContain(ActionType.ChooseBuild)
    })

    it('builds the rulebook’s example: five track through three 1-point cities, for 3 points', () => {
        const runs = runActions(blueFromSuburb1(), [
            chooseBlue,
            buildIn(AUBE_HEX),
            buildIn('hex.fr.3-1'),
            buildIn('hex.fr.4-2'),
            buildIn(DOLE_HEX),
            buildIn(EURE_HEX)
        ])
        const after = runs[runs.length - 1].after
        expect(after.points['railroad.blue']).toBe(3)
        expect(after.boxes['railroad.blue']).toBe(runs[0].before.boxes['railroad.blue'] - 5)
        expect(runs.slice(1).map((run) => run.processed[0])).toMatchObject(
            [1, 0, 0, 1, 1].map((pointsGained) => ({
                type: ActionType.BuildTrack,
                metadata: { railroadId: 'railroad.blue', pointsGained }
            }))
        )
        expect(cubeAccountingErrors(after)).toEqual([])
    })

    it('finishes the build by itself once five track are placed', () => {
        const runs = runActions(blueFromSuburb1(), [
            chooseBlue,
            buildIn(AUBE_HEX),
            buildIn('hex.fr.3-1'),
            buildIn('hex.fr.4-2'),
            buildIn(DOLE_HEX),
            buildIn(EURE_HEX)
        ])
        const last = runs[runs.length - 1]
        expect(last.processed.map((action) => action.type)).toEqual([
            ActionType.BuildTrack,
            ActionType.FinishBuild
        ])
        expect(last.processed[1]).toMatchObject({
            playerId: 'dana',
            metadata: { railroadId: 'railroad.blue', reason: 'limit', placed: 5 }
        })
        expect(last.after.building).toBeUndefined()
        expect(last.after.machineState).toBe(MachineState.ChoosingAction)
        expect(last.after.activePlayerIds).toEqual(['rhys'])
    })

    it('finishes the build by itself when the railroad’s box runs out', () => {
        // Blue's last two cubes are in its box; the seats hold the rest.
        const state = blueFromSuburb1({
            shares: {
                dana: { 'railroad.blue': 15 },
                rhys: { 'railroad.blue': 14 }
            }
        })
        expect(state.boxes['railroad.blue']).toBe(2)
        const runs = runActions(state, [chooseBlue, buildIn(AUBE_HEX), buildIn('hex.fr.3-1')])
        expect(runs[2].processed[1]).toMatchObject({
            type: ActionType.FinishBuild,
            metadata: { reason: 'empty-box', placed: 2 }
        })
        expect(runs[2].after.boxes['railroad.blue']).toBe(0)
    })

    it('finishes the build by itself when no hex is left to enter', () => {
        // Past 3-1, every way on from the first suburb is full.
        const state = blueFromSuburb1({
            track: {
                [SUBURB_1]: ['railroad.blue'],
                [AUBE_HEX]: ['railroad.red'],
                'hex.fr.1-1': ['railroad.red', 'railroad.green'],
                'hex.fr.1-3': ['railroad.red', 'railroad.green'],
                'hex.fr.3-3': ['railroad.red', 'railroad.green'],
                'hex.fr.4-0': ['railroad.red', 'railroad.green'],
                'hex.fr.4-2': ['railroad.red', 'railroad.green']
            }
        })
        const runs = runActions(state, [chooseBlue, buildIn('hex.fr.3-1')])
        expect(runs[1].processed[1]).toMatchObject({
            type: ActionType.FinishBuild,
            metadata: { reason: 'nothing-legal', placed: 1 }
        })
    })

    it('places one track an action and refuses End build before the first (rules-interpretations: One track an action)', () => {
        const [chosen] = runActions(blueFromSuburb1(), [chooseBlue])
        expect(offeredTo(chosen.after, 'dana')).toEqual([ActionType.BuildTrack])
        expect(() =>
            runAction(chosen.after, { type: ActionType.EndBuild, playerId: 'dana' })
        ).toThrow()
        const built = runAction(chosen.after, buildIn(AUBE_HEX))
        expect(offeredTo(built.after, 'dana').sort()).toEqual(
            [ActionType.BuildTrack, ActionType.EndBuild].sort()
        )
        const ended = runAction(built.after, { type: ActionType.EndBuild, playerId: 'dana' })
        expect(ended.processed[0]).toMatchObject({
            metadata: { railroadId: 'railroad.blue', placed: 1 }
        })
        expect(ended.after.building).toBeUndefined()
        expect(ended.after.activePlayerIds).toEqual(['rhys'])
    })

    it('scores a city as the track enters it, and lets the build go on past Marseille (rules-interpretations: City points, Marseille)', () => {
        const state = blueFromSuburb1({ track: { [SUBURB_4]: ['railroad.blue'] } })
        const runs = runActions(state, [chooseBlue, buildIn(FIXTURE_MARSEILLE_HEX)])
        const inMarseille = runs[1].after
        expect(inMarseille.points['railroad.blue']).toBe(4)
        expect(inMarseille.machineState).toBe(MachineState.Building)
        expect(offeredTo(inMarseille, 'dana')).toContain(ActionType.BuildTrack)
        const onward = runAction(inMarseille, buildIn('hex.fr.1-7'))
        expect(onward.after.building).toEqual({ railroadId: 'railroad.blue', placed: 2 })
        expect(onward.after.points['railroad.blue']).toBe(4)
    })

    it('refuses a hex the placement test refuses, a hex off the map and a sixth track', () => {
        const [chosen] = runActions(blueFromSuburb1(), [chooseBlue])
        expect(() => runAction(chosen.after, buildIn(FIXTURE_PARIS_HEX))).toThrow()
        expect(() => runAction(chosen.after, buildIn('hex.fr.4-8'))).toThrow()
        expect(verdictIn(chosen.after, FIXTURE_PARIS_HEX)).toEqual({
            legal: false,
            reason: 'paris'
        })
        expect(verdictIn(chosen.after, 'hex.fr.9-9')).toEqual({ legal: false, reason: 'off-map' })
        const fiveBuilt = blueFromSuburb1({ building: { railroadId: 'railroad.blue', placed: 5 } })
        expect(verdictIn(fiveBuilt, AUBE_HEX)).toEqual({ legal: false, reason: 'build-limit' })
    })

    it('lets only the seat whose turn it is build', () => {
        const [chosen] = runActions(blueFromSuburb1(), [chooseBlue])
        expect(() => runAction(chosen.after, { ...buildIn(AUBE_HEX), playerId: 'rhys' })).toThrow()
        expect(offeredTo(chosen.after, 'rhys')).toEqual([])
    })
})
