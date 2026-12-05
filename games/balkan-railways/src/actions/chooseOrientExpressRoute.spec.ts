import { assert, type GameAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { ActionSpace } from '../data/actionSpaces.js'
import { BALKAN_MAP } from '../data/balkanMap.js'
import type { HexId } from '../data/hexes.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type {
    BalkanRailwaysGameState,
    HydratedBalkanRailwaysGameState,
    RailwayRef,
    TrackCube
} from '../model/gameState.js'
import { BK, cubesInFirstHexes, triesteToApproach } from '../testing/balkanHexes.js'
import { runAction, stateWithPlayers, type PlayerChanges } from '../testing/fixtures.js'
import { isBuildTrack } from './buildTrack.js'
import {
    isChooseOrientExpressRoute,
    type ChooseOrientExpressRouteMetadata
} from './chooseOrientExpressRoute.js'
import { isCollectIncome } from './collectIncome.js'
import { isEndGame } from './endGame.js'
import { isEndTurn } from './endTurn.js'

const PATH = triesteToApproach()
const APPROACH = PATH[PATH.length - 1]
// The last urban hex before the Approach, where Rhys's and Dana's railways can meet.
const MEETING = PATH[PATH.length - 4]

function cubesOf(playerId: string, hexIds: readonly HexId[], firstOrder: number): TrackCube[] {
    return hexIds.map((hexId, index) => ({ hexId, playerId, order: firstOrder + index }))
}

// Dana's railway runs from Trieste to the hex beside the Approach.
const DANA_ALONE = cubesOf('dana', PATH.slice(0, -1), 1)
// Rhys's runs from Trieste to the meeting city; Dana's from beside it to the Approach.
const RHYS_THEN_DANA = [
    ...cubesOf('rhys', PATH.slice(0, -3), 1),
    ...cubesOf('dana', PATH.slice(-3), 100)
]

function building(
    action: ActionSpace,
    changes: Partial<BalkanRailwaysGameState>,
    players: PlayerChanges = {}
): HydratedBalkanRailwaysGameState {
    return stateWithPlayers(
        { ...players, dana: { lastAction: action, ...players.dana } },
        { machineState: MachineState.Building, ...changes }
    )
}

function build(state: HydratedBalkanRailwaysGameState, hexes: HexId[]) {
    return runAction(state, { type: ActionType.BuildTrack, playerId: 'dana', hexes })
}

function pick(state: HydratedBalkanRailwaysGameState, route: RailwayRef[]) {
    return runAction(state, { type: ActionType.ChooseOrientExpressRoute, playerId: 'dana', route })
}

// Dana's lone Approach Start, which joins her railway from Trieste.
function soloJoin(players: PlayerChanges = {}) {
    return build(building(ActionSpace.Start, { track: DANA_ALONE }, players), [APPROACH]).after
}

// Dana's Expand into the meeting city, joining her railway to Rhys's.
function sharedJoin(changes: Partial<BalkanRailwaysGameState> = {}, players: PlayerChanges = {}) {
    const state = building(ActionSpace.Expand, { track: RHYS_THEN_DANA, ...changes }, players)
    return build(state, [MEETING])
}

function metadataOf(processed: GameAction[]): ChooseOrientExpressRouteMetadata {
    const action = processed.find(isChooseOrientExpressRoute)
    assert(action?.metadata, 'The route was picked')
    return action.metadata
}

describe('the Orient Express Bonus (rules-interpretations.md, Orient Express)', () => {
    it('builds on a board where a railway can run from Trieste to an Approach', () => {
        expect(BALKAN_MAP.kind(PATH[0])).toBe('trieste')
        expect(BALKAN_MAP.kind(APPROACH)).toBe('istanbul-approach')
        expect(BALKAN_MAP.isUrban(MEETING)).toBe(true)
    })

    it('has the builder pick a route after the build that first joins Trieste to an Approach', () => {
        const state = soloJoin()
        expect(state.machineState).toBe(MachineState.ChoosingOrientExpressRoute)
        expect(state.activePlayerIds).toEqual(['dana'])
    })

    it('raises each owner’s income by $5 a railway, forgives one of the picker’s loans and records the claim', () => {
        const joined = sharedJoin({}, { dana: { cash: 10, loans: 3 } }).after
        expect(joined.getPlayerState('dana')).toMatchObject({ cash: 6, loans: 3 })
        const route = [
            { playerId: 'rhys', hexId: BK.trieste },
            { playerId: 'dana', hexId: MEETING }
        ]
        const { afterAction: after, processed } = pick(joined, route)
        expect(after.getPlayerState('rhys').income).toBe(5)
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 6, loans: 2 })
        expect(after.orientExpress).toEqual({
            playerId: 'dana',
            route: [
                { playerId: 'rhys', hexIds: expect.arrayContaining([BK.trieste, MEETING]) },
                { playerId: 'dana', hexIds: expect.arrayContaining([MEETING, APPROACH]) }
            ]
        })
        expect(metadataOf(processed)).toEqual({
            round: 1,
            gains: [
                { playerId: 'rhys', railways: 1, incomeGained: 5, incomeMarkersTaken: 0 },
                { playerId: 'dana', railways: 1, incomeGained: 5, incomeMarkersTaken: 0 }
            ],
            loanForgiven: true
        })
    })

    it('forgives nothing to a picker with no loans', () => {
        const { afterAction: after, processed } = pick(soloJoin(), [
            { playerId: 'dana', hexId: BK.trieste }
        ])
        expect(after.getPlayerState('dana').loans).toBe(0)
        expect(metadataOf(processed).loanForgiven).toBe(false)
    })

    it('counts the picker’s own gain in this turn’s income', () => {
        const { processed } = pick(soloJoin(), [{ playerId: 'dana', hexId: BK.trieste }])
        expect(processed.find(isCollectIncome)?.metadata).toEqual({ round: 1, amount: 7 + 5 })
    })

    it('still lets the picker pay off one loan that turn', () => {
        const joined = soloJoin({ dana: { loans: 2 } })
        const { after } = pick(joined, [{ playerId: 'dana', hexId: BK.trieste }])
        expect(after.machineState).toBe(MachineState.PayingOff)
        expect(after.getPlayerState('dana')).toMatchObject({ loans: 1, cash: 12 - 1 })
        const paid = runAction(after, { type: ActionType.PayOffLoan, playerId: 'dana' }).after
        expect(paid.getPlayerState('dana')).toMatchObject({ loans: 0, cash: 5 })
    })

    it('triggers on the first joining build only', () => {
        const claim = { playerId: 'ann', route: [{ playerId: 'ann', hexIds: [BK.zagreb] }] }
        const { after, processed } = sharedJoin({ orientExpress: claim })
        const joiningBuild = processed[0]
        assert(isBuildTrack(joiningBuild), 'The first action is the build')
        expect(joiningBuild.metadata?.joinsOrientExpress).toBe(false)
        expect(after.machineState).not.toBe(MachineState.ChoosingOrientExpressRoute)
        expect(after.orientExpress).toEqual(claim)
    })

    it('raises the income of a player who is out of the game when their railway is on the route', () => {
        const joined = sharedJoin({ out: ['rhys'] }).after
        const { after } = pick(joined, [
            { playerId: 'rhys', hexId: BK.trieste },
            { playerId: 'dana', hexId: MEETING }
        ])
        expect(after.getPlayerState('rhys').income).toBe(5)
    })

    it('ends the game at the end of the turn when a payout takes another player’s last supply cube', () => {
        const filler = cubesInFirstHexes('rhys', 6, 200)
        const joined = sharedJoin(
            { track: [...RHYS_THEN_DANA, ...filler] },
            { rhys: { income: 18 } }
        ).after
        expect(joined.supplyOf('rhys')).toBe(1)
        const { after, processed } = pick(joined, [
            { playerId: 'rhys', hexId: BK.trieste },
            { playerId: 'dana', hexId: MEETING }
        ])
        expect(after.getPlayerState('rhys')).toMatchObject({ income: 23, incomeMarkers: 2 })
        expect(after.supplyOf('rhys')).toBe(0)
        expect(processed.find(isEndTurn)?.metadata?.gameEnds).toBe(true)
        expect(processed.find(isEndGame)?.metadata?.winningPlayerIds).toEqual(
            after.winningPlayerIds
        )
        expect(after.machineState).toBe(MachineState.Ended)
        expect(after.result).toBeDefined()
    })

    it('ends the game when a payout takes the last supply cube of a player who is out', () => {
        const filler = cubesInFirstHexes('rhys', 6, 200)
        const joined = sharedJoin(
            { track: [...RHYS_THEN_DANA, ...filler], out: ['rhys'] },
            { rhys: { income: 18 } }
        ).after
        const { after, processed } = pick(joined, [
            { playerId: 'rhys', hexId: BK.trieste },
            { playerId: 'dana', hexId: MEETING }
        ])
        expect(after.supplyOf('rhys')).toBe(0)
        expect(processed.find(isEndTurn)?.metadata).toMatchObject({
            removed: false,
            gameEnds: true
        })
        expect(after.machineState).toBe(MachineState.Ended)
    })
})

describe('refused routes (rules-interpretations.md, Orient Express)', () => {
    it('refuses a route that does not reach an Approach', () => {
        const joined = sharedJoin().after
        expect(() => pick(joined, [{ playerId: 'rhys', hexId: BK.trieste }])).toThrow(
            /: not-to-istanbul$/
        )
    })

    it('refuses a route repeating a railway', () => {
        const joined = sharedJoin().after
        const route = [
            { playerId: 'rhys', hexId: BK.trieste },
            { playerId: 'dana', hexId: MEETING },
            { playerId: 'dana', hexId: APPROACH }
        ]
        expect(() => pick(joined, route)).toThrow(/: repeats-railway$/)
    })

    it('refuses a hex where the player named has no railway', () => {
        const joined = sharedJoin().after
        expect(() => pick(joined, [{ playerId: 'ann', hexId: BK.trieste }])).toThrow(/ann/)
    })
})
