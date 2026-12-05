import { ActionSource, createAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import type { HexId } from '../data/hexes.js'
import type { CityId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { Track } from '../model/gameState.js'
import { cubesLeft } from '../rules/supply.js'
import { FIXTURE_BOARD, fixtureHexId as hex } from '../testing/fixtureMap.js'
import {
    afterAll,
    chartered,
    hydrated,
    lastRun,
    metadataOf,
    runAction,
    runActions,
    stateAt,
    typesOf,
    undoRun,
    validActions,
    winCharter
} from '../testing/fixtures.js'
import { FinishBuild, HydratedFinishBuild } from './finishBuild.js'
import { HydratedPlaceCube, PlaceCube } from './placeCube.js'
import { useFixtureBoard } from '../testing/specBoard.js'

useFixtureBoard()

const city = (cityId: CityId) => FIXTURE_BOARD.cityHexId(cityId)

const placeCube = (hexId: HexId, playerId = 'dana') => ({
    type: ActionType.PlaceCube,
    playerId,
    hexId
})
const finishBuild = (playerId = 'dana') => ({ type: ActionType.FinishBuild, playerId })

const placeCubeAction = (hexId: HexId, playerId = 'dana') =>
    new HydratedPlaceCube(createAction(PlaceCube, { playerId, hexId, source: ActionSource.User }))
const finishBuildAction = (playerId = 'dana') =>
    new HydratedFinishBuild(createAction(FinishBuild, { playerId, source: ActionSource.User }))

// Dana has chartered South Carolina, green, for $12, with two passes in a row before her turn.
const scCharter = () => afterAll(winCharter('south-sc', 12, { consecutivePasses: 2 }))

// Memphis & Charleston, a "+1" railroad, for $9: three cubes reach Atlanta and nothing more.
const mcCharter = () => afterAll(winCharter('south-mc', 9))

// South Carolina, green, already from Charleston to Wilmington.
const SC_TO_WILMINGTON: Track = {
    [city('south-charleston')]: ['south-sc'],
    [city('south-wilmington')]: ['south-sc']
}

describe('a build, one cube per action (rules-interpretations: One cube per action)', () => {
    it('offers the builder only cube placements until a charter build reaches its second city', () => {
        const state = scCharter()
        expect(state.machineState).toBe(MachineState.Building)
        expect(state.activePlayerIds).toEqual(['dana'])
        expect(validActions(state, 'dana')).toEqual([ActionType.PlaceCube])
        expect(validActions(state, 'rhys')).toEqual([])
    })

    it('places one cube, paying $3 from the treasury, and records its cost and victory points', () => {
        const run = runAction(scCharter(), placeCube(city('south-charleston')))
        expect(metadataOf(run.processed[0])).toEqual({
            turn: 1,
            railroadId: 'south-sc',
            cost: 3,
            paidFrom: 'treasury',
            vp: { city: 1, colours: [], charterBonus: 0 },
            madeAvailable: []
        })
        const state = afterAll([run])
        expect(state.building).toMatchObject({ treasury: 9, cubesPlaced: 1 })
        expect(state.track[city('south-charleston')]).toEqual(['south-sc'])
        expect(state.getPlayerState('dana').vp).toBe(1)
        expect(state.getPlayerState('dana').cash).toBe(18)
        expect(cubesLeft(state, 'green')).toBe(30)
    })

    it('pays the charter bonus on the cube that reaches the second city, then offers to finish (rules-interpretations: Charter bonus)', () => {
        const runs = runActions(scCharter(), [
            placeCube(city('south-charleston')),
            placeCube(city('south-wilmington'))
        ])
        expect(metadataOf(lastRun(runs).processed[0])).toMatchObject({
            vp: { city: 1, colours: [], charterBonus: 1 }
        })
        const state = afterAll(runs)
        expect(state.getPlayerState('dana').vp).toBe(3)
        expect(validActions(state, 'dana')).toEqual([ActionType.PlaceCube, ActionType.FinishBuild])
    })

    it('refuses a first cube away from the home city, a hex off the map, and anyone but the builder', () => {
        const state = scCharter()
        expect(placeCubeAction(hex(7, 3)).verdict(state)).toEqual({
            legal: false,
            reason: 'not-connected'
        })
        expect(placeCubeAction('hex.40.40').verdict(state)).toEqual({
            legal: false,
            reason: 'off-map'
        })
        expect(placeCubeAction(city('south-charleston'), 'rhys').verdict(state)).toEqual({
            legal: false,
            reason: 'not-the-builder'
        })
    })

    it('refuses a cube that would leave no way to a second city (rules-interpretations: Building towards the second city)', () => {
        const state = afterAll(runActions(mcCharter(), [placeCube(city('south-memphis'))]))
        expect(placeCubeAction(hex(0, 1)).verdict(state)).toEqual({
            legal: false,
            reason: 'strands-second-city'
        })
        expect(placeCubeAction(hex(1, 0)).verdict(state)).toEqual({ legal: true })
    })

    it('refuses to finish a charter build before its second city', () => {
        const state = afterAll(runActions(scCharter(), [placeCube(city('south-charleston'))]))
        expect(finishBuildAction().verdict(state)).toEqual({
            legal: false,
            reason: 'second-city-not-reached'
        })
    })

    it('sends the treasury left to the bank and ends the turn, a completed action ending the passes in a row', () => {
        const runs = runActions(scCharter(), [
            placeCube(city('south-charleston')),
            placeCube(city('south-wilmington')),
            finishBuild()
        ])
        expect(metadataOf(lastRun(runs).processed[0])).toEqual({
            turn: 1,
            kind: 'charter',
            railroadId: 'south-sc',
            returned: 6
        })
        const state = afterAll(runs)
        expect(state.getPlayerState('dana').cash).toBe(18)
        expect(state.building).toBeUndefined()
        expect(state.consecutivePasses).toBe(0)
        expect(state.machineState).toBe(MachineState.ChoosingAction)
        expect(state.activePlayerIds).toEqual(['rhys'])
    })

    it('waits for the builder to finish once the money left cannot pay for a cube, after the cube that spent it', () => {
        const runs = runActions(mcCharter(), [
            placeCube(city('south-memphis')),
            placeCube(hex(1, 0)),
            placeCube(city('south-atlanta'))
        ])
        const last = lastRun(runs)
        expect(typesOf(last)).toEqual([ActionType.PlaceCube])
        expect(metadataOf(last.processed[0])).toEqual({
            turn: 1,
            railroadId: 'south-mc',
            cost: 3,
            paidFrom: 'treasury',
            vp: { city: 2, colours: [], charterBonus: 2 },
            madeAvailable: ['south-mw', 'south-wp']
        })
        const spent = afterAll(runs)
        expect(spent.machineState).toBe(MachineState.Building)
        expect(validActions(spent, 'dana')).toEqual([ActionType.FinishBuild])
        const finished = runAction(spent, finishBuild())
        expect(typesOf(finished)).toEqual([ActionType.FinishBuild])
        expect(metadataOf(finished.processed[0])).toMatchObject({ returned: 0 })
        const state = afterAll([finished])
        expect(state.railroads['south-mw']).toEqual({ status: 'available' })
        expect(state.railroads['south-wp']).toEqual({ status: 'available' })
        expect(state.getPlayerState('dana').vp).toBe(1 + 0 + 4)
        expect(state.machineState).toBe(MachineState.ChoosingAction)
    })

    it('waits for the builder to finish when money is left but no placement is', () => {
        const state = stateAt({
            machineState: MachineState.Building,
            railroads: { 'south-noj': chartered('purple'), 'south-cen': chartered('purple') },
            shares: { 'south-noj': { charterHolderId: 'dana', charterFlipped: false } },
            track: {
                [city('south-new-orleans')]: ['south-noj'],
                [city('south-savannah')]: ['south-cen'],
                [hex(5, 3)]: ['south-cen']
            },
            building: {
                kind: 'charter',
                playerId: 'dana',
                railroadId: 'south-noj',
                treasury: 9,
                cubesPlaced: 1
            }
        })
        const run = runAction(state, placeCube(city('south-mobile')))
        expect(typesOf(run)).toEqual([ActionType.PlaceCube])
        const after = afterAll([run])
        expect(cubesLeft(after, 'purple')).toBe(0)
        expect(after.machineState).toBe(MachineState.Building)
        expect(validActions(after, 'dana')).toEqual([ActionType.FinishBuild])
    })
})

describe('Undo in a build (rules-interpretations: One cube per action)', () => {
    it('takes back one cube at a time, its cost and victory points with it', () => {
        const runs = runActions(scCharter(), [
            placeCube(city('south-charleston')),
            placeCube(city('south-wilmington'))
        ])
        const [first, second] = runs
        expect(undoRun(second)).toEqual(second.before)
        expect(undoRun(first)).toEqual(first.before)
        expect(hydrated(undoRun(second)).getPlayerState('dana').vp).toBe(1)
    })

    it('takes back the cube that spent the money, the build still open until the builder finishes', () => {
        const runs = runActions(mcCharter(), [
            placeCube(city('south-memphis')),
            placeCube(hex(1, 0)),
            placeCube(city('south-atlanta'))
        ])
        const last = lastRun(runs)
        expect(typesOf(last)).toEqual([ActionType.PlaceCube])
        expect(undoRun(last)).toEqual(last.before)
        expect(hydrated(undoRun(last)).machineState).toBe(MachineState.Building)
    })
})

describe('who builds and who pays (rules-interpretations: Who pays for a cube)', () => {
    it('lets a Common share’s winner place no cubes and finish at once (rules-interpretations: Common share build)', () => {
        const state = stateAt({
            machineState: MachineState.Building,
            railroads: { 'south-sc': chartered('green') },
            shares: {
                'south-sc': {
                    charterHolderId: 'dana',
                    commonHolderId: 'rhys',
                    charterFlipped: true
                }
            },
            track: SC_TO_WILMINGTON,
            building: {
                kind: 'common',
                playerId: 'rhys',
                railroadId: 'south-sc',
                treasury: 6,
                cubesPlaced: 0
            }
        })
        expect(validActions(state, 'rhys')).toEqual([ActionType.PlaceCube, ActionType.FinishBuild])
        const run = runAction(state, finishBuild('rhys'))
        expect(metadataOf(run.processed[0])).toEqual({
            turn: 1,
            kind: 'common',
            railroadId: 'south-sc',
            returned: 6,
            saleMarker: 1
        })
        expect(afterAll([run]).getPlayerState('rhys').cash).toBe(30)
    })

    it('pays a presidential build’s cubes from the President’s own cash, one cube at least before finishing', () => {
        const state = stateAt({
            machineState: MachineState.Building,
            railroads: { 'south-sc': chartered('green') },
            shares: { 'south-sc': { charterHolderId: 'dana', charterFlipped: false } },
            track: SC_TO_WILMINGTON,
            building: {
                kind: 'presidential',
                playerId: 'dana',
                railroadId: 'south-sc',
                cubesPlaced: 0
            }
        })
        expect(validActions(state, 'dana')).toEqual([ActionType.PlaceCube])
        expect(finishBuildAction().verdict(state)).toEqual({
            legal: false,
            reason: 'no-cube-placed'
        })
        const placed = afterAll(runActions(state, [placeCube(hex(7, 3))]))
        expect(placed.getPlayerState('dana').cash).toBe(27)
        expect(validActions(placed, 'dana')).toEqual([ActionType.PlaceCube, ActionType.FinishBuild])
        const run = runAction(placed, finishBuild())
        expect(metadataOf(run.processed[0])).toMatchObject({ kind: 'presidential', returned: 0 })
        expect(afterAll([run]).getPlayerState('dana').cash).toBe(27)
    })
})
