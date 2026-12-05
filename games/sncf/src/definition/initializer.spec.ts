import { Color } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import type { MapId } from '../data/maps.js'
import { openingDraw, PLAYER_COUNTS } from '../data/playerCounts.js'
import { bagCubesPerRailroad, RAILROAD_IDS, RAILROADS } from '../data/railroads.js'
import { HydratedSncfGameState } from '../model/gameState.js'
import { knownShares } from '../model/playerState.js'
import { FIXTURE_SUBURB_HEXES } from '../testing/fixtureMap.js'
import {
    canonicalOf,
    createGame,
    createGameFor,
    engine,
    FIXTURE_PLAYER_IDS,
    fixturePlayerIds,
    freshState,
    masterSeed
} from '../testing/fixtures.js'
import { cubeAccountingErrors } from '../testing/invariants.js'
import { SncfRuntime } from './runtime.js'
import { MachineState } from './states.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

// The setup of a table of the fixture seats, from the given random streams.
function setUp(
    playerCount: number,
    { publicSeed, protectedSeed }: { publicSeed: number; protectedSeed: number },
    mapId?: MapId
): HydratedSncfGameState {
    const game = createGame(playerCount, 11, mapId)
    const raw = engine.generateUninitializedState(game, masterSeed)
    raw.id = 'sncf-setup'
    raw.prng = { seed: publicSeed, invocations: 0 }
    raw.protectedPrng = { seed: protectedSeed, invocations: 0 }
    return SncfRuntime.initializer.initializeGameState(game, raw, {
        playerIds: fixturePlayerIds(playerCount)
    })
}

function holdingsOf(state: HydratedSncfGameState) {
    return state.players.map((player) => knownShares(player))
}

describe('the opening draw and the boxes (Setup)', () => {
    it.each(PLAYER_COUNTS)('deals each of %i seats its opening draw', (playerCount) => {
        const state = freshState(playerCount)
        const draw = openingDraw(playerCount)
        expect(draw).toBe({ 3: 10, 4: 8, 5: 6, 6: 5 }[playerCount])
        for (const player of state.players) {
            expect(player.shareCount).toBe(draw)
            expect(Object.values(knownShares(player)).reduce((sum, n) => sum + (n ?? 0), 0)).toBe(
                draw
            )
        }
    })

    it.each(PLAYER_COUNTS)(
        'accounts for every cube with %i seats: marker, suburb, drawn shares and the boxes',
        (playerCount) => {
            for (const mapId of ['map.fr', 'map.de'] as const) {
                expect(cubeAccountingErrors(canonicalOf(freshState(playerCount, mapId)))).toEqual(
                    []
                )
            }
        }
    )

    it('puts the rest of the bag in the boxes: 31 a colour on France and 32 on Germany', () => {
        for (const mapId of ['map.fr', 'map.de'] as const) {
            const state = freshState(4, mapId)
            const boxed = RAILROAD_IDS.reduce((sum, railroadId) => sum + state.boxes[railroadId], 0)
            expect(boxed).toBe(6 * bagCubesPerRailroad(mapId) - 4 * openingDraw(4))
            expect(bagCubesPerRailroad(mapId)).toBe(mapId === 'map.fr' ? 31 : 32)
        }
    })

    it('sets the same table from the same seed, and another from another', () => {
        const first = setUp(4, { publicSeed: 3, protectedSeed: 5 })
        const again = setUp(4, { publicSeed: 3, protectedSeed: 5 })
        expect(again.dehydrate()).toEqual(first.dehydrate())
        const other = setUp(4, { publicSeed: 4, protectedSeed: 6 })
        expect(holdingsOf(other)).not.toEqual(holdingsOf(first))
    })

    it('draws from the protected stream: another protected seed changes the holdings alone', () => {
        const first = setUp(4, { publicSeed: 3, protectedSeed: 5 })
        const second = setUp(4, { publicSeed: 3, protectedSeed: 6 })
        expect(holdingsOf(second)).not.toEqual(holdingsOf(first))
        expect(second.track).toEqual(first.track)
        expect(second.players.map((player) => player.color)).toEqual(
            first.players.map((player) => player.color)
        )
        expect(first.protectedPrng).toMatchObject({ seed: 5 })
        expect(first.protectedPrng?.invocations).toBeGreaterThan(0)
    })

    it('starts the suburbs from the public stream: another public seed leaves the holdings', () => {
        const first = setUp(4, { publicSeed: 3, protectedSeed: 5 })
        const second = setUp(4, { publicSeed: 4, protectedSeed: 5 })
        expect(second.track).not.toEqual(first.track)
        expect(holdingsOf(second)).toEqual(holdingsOf(first))
    })
})

describe('the starting track (Setup)', () => {
    it.each([1, 2, 3, 4, 5, 6, 7, 8])(
        'starts the six railroads in the six Paris Suburbs, one each (seed %i)',
        (publicSeed) => {
            const state = setUp(4, { publicSeed, protectedSeed: 5 })
            expect(Object.keys(state.track).sort()).toEqual([...FIXTURE_SUBURB_HEXES].sort())
            const starts = FIXTURE_SUBURB_HEXES.map((hexId) => state.track[hexId])
            expect(starts.every((railroadIds) => railroadIds?.length === 1)).toBe(true)
            expect(new Set(starts.flat())).toEqual(new Set(RAILROAD_IDS))
        }
    )

    it('starts no railroad on the map in Germany', () => {
        expect(freshState(4, 'map.de').track).toEqual({})
    })
})

describe('SncfGameInitializer (Setup)', () => {
    it('seats 3 to 6 players and refuses 2 or 7 (rules-interpretations: Players)', () => {
        for (const playerCount of [3, 4, 5, 6]) {
            expect(freshState(playerCount).players).toHaveLength(playerCount)
        }
        for (const playerIds of [
            ['dana', 'rhys'],
            [...FIXTURE_PLAYER_IDS, 'seventh']
        ]) {
            expect(() => engine.startGame(createGameFor(playerIds), { masterSeed })).toThrow(
                /3 to 6 players/
            )
        }
    })

    it('gives the first seat the Locomotive and the first turn, choosing an action', () => {
        const state = freshState(4)
        expect(state.turnManager.turnOrder).toEqual(['dana', 'rhys', 'ann', 'tovah'])
        expect(state.activePlayerIds).toEqual(['dana'])
        expect(state.turnManager.currentTurn()?.playerId).toBe('dana')
        expect(state.machineState).toBe(MachineState.ChoosingAction)
    })

    it('deals up to five seats colours apart from the railroads, and green only to a sixth (the six-player exception)', () => {
        const railroadColours = RAILROADS.map((railroad) => railroad.colour)
        for (const playerCount of [3, 4, 5]) {
            const colours = freshState(playerCount).players.map((player) => player.color)
            expect(colours.some((colour) => railroadColours.includes(colour))).toBe(false)
            expect(new Set(colours).size).toBe(playerCount)
        }
        const six = freshState(6).players.map((player) => player.color)
        expect(new Set(six).size).toBe(6)
        expect(six.filter((colour) => railroadColours.includes(colour))).toEqual([Color.Green])
    })
})
