import { ActionSource, assertExists } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { hexIdAt, type HexId } from '../data/hexes.js'
import type { RailroadId } from '../data/railroads.js'
import { BUILD_POINTS } from '../data/terrain.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { legalPlacements, type LegalPlacement } from '../rules/placement.js'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import {
    hydrated,
    metadataOf,
    railroad,
    runAction,
    stateAt,
    undoRun,
    type StateRecipe
} from '../testing/fixtures.js'
import { HydratedBuildTrack } from './buildTrack.js'

vi.mock('../data/coloradoMap.js', async (importOriginal) =>
    (await import('../testing/fixtureMap.js')).withFixtureBoard(await importOriginal())
)

const board = FIXTURE_BOARD
const DENVER = board.cityHexId('denver')
const PUEBLO = board.cityHexId('pueblo')

function building(recipe: StateRecipe = {}): HydratedColoradoMidlandGameState {
    return stateAt({
        machineState: MachineState.Building,
        building: { pointsLeft: BUILD_POINTS },
        railroads: [railroad('railroad.purple'), railroad('railroad.red')],
        track: { [DENVER]: ['railroad.purple'], [PUEBLO]: ['railroad.red'] },
        ...recipe
    })
}

function buildTrack(railroadId: RailroadId, hexId: HexId, playerId = 'dana') {
    return new HydratedBuildTrack({
        id: 'a',
        gameId: 'g',
        source: ActionSource.User,
        type: ActionType.BuildTrack,
        playerId,
        railroadId,
        hexId
    })
}

function run(
    state: HydratedColoradoMidlandGameState,
    { railroadId, hexId }: Pick<LegalPlacement, 'railroadId' | 'hexId'>,
    playerId = 'dana'
) {
    return runAction(state, { type: ActionType.BuildTrack, playerId, railroadId, hexId })
}

function firstLegal(
    state: HydratedColoradoMidlandGameState,
    railroadId: RailroadId,
    cost?: number
): LegalPlacement {
    const placement = legalPlacements(board, state, BUILD_POINTS).find(
        (candidate) =>
            candidate.railroadId === railroadId && (cost === undefined || candidate.cost === cost)
    )
    assertExists(placement, `${railroadId} has no legal placement`)
    return placement
}

describe('placing a cube (Build Railroad Track)', () => {
    it('puts one cube of the railroad in the hex and pays its cost from the points left', () => {
        const state = building()
        const placement = firstLegal(state, 'railroad.purple', 1)
        const after = hydrated(run(state, placement).after)
        expect(after.track[placement.hexId]).toEqual(['railroad.purple'])
        expect(after.building).toEqual({ pointsLeft: BUILD_POINTS - 1 })
        expect(after.machineState).toBe(MachineState.Building)
    })

    it('records the cost and the points left', () => {
        const state = building()
        const placement = firstLegal(state, 'railroad.purple', 1)
        expect(run(state, placement).processed.map(metadataOf)).toEqual([
            {
                round: 1,
                cost: 1,
                pointsLeft: BUILD_POINTS - 1,
                bigBonusPayees: [],
                takeoverOffered: false
            }
        ])
    })

    it('builds for any started railroad, whoever started it (rules-interpretations: Railroads are neutral)', () => {
        const state = building({ turnPlayerId: 'ann' })
        const placement = firstLegal(state, 'railroad.red')
        expect(hydrated(run(state, placement, 'ann').after).track[placement.hexId]).toContain(
            'railroad.red'
        )
    })

    it('extends a railroad from a cube placed earlier in the same Build (rules-interpretations: Placement by placement)', () => {
        const state = building()
        const nextToDenver = hexIdAt({ q: 1, r: 0 })
        const beyond = hexIdAt({ q: 2, r: 0 })
        expect(buildTrack('railroad.purple', beyond).verdict(state)).toEqual({
            legal: false,
            reason: 'not-adjacent-to-own-track'
        })
        const after = hydrated(
            run(state, { railroadId: 'railroad.purple', hexId: nextToDenver }).after
        )
        expect(buildTrack('railroad.purple', beyond).verdict(after)).toEqual({
            legal: true,
            cost: board.cost(beyond)
        })
    })

    it('mixes railroads within one Build', () => {
        const state = building()
        const purple = hydrated(run(state, firstLegal(state, 'railroad.purple', 1)).after)
        const red = firstLegal(purple, 'railroad.red', 1)
        const after = hydrated(run(purple, red).after)
        expect(after.track[red.hexId]).toContain('railroad.red')
        expect(after.building).toEqual({ pointsLeft: BUILD_POINTS - 2 })
    })

    it('refuses a placement outside the builder’s own Build', () => {
        const placement = firstLegal(building(), 'railroad.purple')
        expect(
            buildTrack(placement.railroadId, placement.hexId, 'rhys').verdict(building())
        ).toEqual({ legal: false, reason: 'not-building-turn' })
        const choosing = stateAt({ railroads: building().railroads, track: building().track })
        expect(buildTrack(placement.railroadId, placement.hexId).verdict(choosing)).toEqual({
            legal: false,
            reason: 'not-building-turn'
        })
        expect(() => run(building(), placement, 'rhys')).toThrow(/not an active player/)
        expect(() => run(choosing, placement)).toThrow(/not valid/)
    })

    it('refuses a hex off the map', () => {
        expect(buildTrack('railroad.purple', 'hex.99.99').verdict(building())).toEqual({
            legal: false,
            reason: 'off-map'
        })
    })

    it('refuses what the placement test refuses, with its reason', () => {
        const state = building({ building: { pointsLeft: 1 } })
        const nextToDenver = board.adjacentHexIds(DENVER)
        const pass = board.hexes.find((hex) => hex.terrain === 'pass')
        assertExists(pass, 'The map has a pass')
        expect(buildTrack('railroad.blue', nextToDenver[0]).verdict(state)).toEqual({
            legal: false,
            reason: 'railroad-not-started'
        })
        expect(buildTrack('railroad.purple', pass.id).verdict(state)).toEqual({
            legal: false,
            reason: 'cost-over-points-left'
        })
        expect(buildTrack('railroad.purple', DENVER).verdict(state)).toEqual({
            legal: false,
            reason: 'railroad-in-hex'
        })
        expect(() => run(state, { railroadId: 'railroad.purple', hexId: pass.id })).toThrow(
            /not valid/
        )
    })

    it('refuses a full hex, and a hex away from the railroad’s own track', () => {
        const nextToDenver = board.adjacentHexIds(DENVER)[0]
        const others: RailroadId[] = ['railroad.red', 'railroad.green']
        const full = building({
            railroads: [railroad('railroad.purple'), ...others.map((id) => railroad(id))],
            track: { [DENVER]: ['railroad.purple'], [nextToDenver]: others }
        })
        expect(buildTrack('railroad.purple', nextToDenver).verdict(full)).toEqual({
            legal: false,
            reason: 'hex-full'
        })
        const away = board.hexes.find(
            (hex) =>
                hex.terrain === 'normal' &&
                hex.id !== DENVER &&
                !board.adjacentHexIds(hex.id).includes(DENVER)
        )
        assertExists(away, 'A normal hex lies away from Denver')
        expect(buildTrack('railroad.purple', away.id).verdict(building())).toEqual({
            legal: false,
            reason: 'not-adjacent-to-own-track'
        })
    })

    it('can be undone within the builder’s turn', () => {
        const state = building()
        const placement = run(state, firstLegal(state, 'railroad.purple', 1))
        expect(undoRun(placement)).toEqual(placement.before)
    })
})
