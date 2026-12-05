import { GameEngine, PlayerStatus, type Game } from '@tabletop/common'
import type { MapId } from '../data/maps.js'
import { Definition } from '../definition/definition.js'
import { GulfMobileOhioRuntime } from '../definition/runtime.js'
import { HydratedGulfMobileOhioGameState } from '../model/gameState.js'

export const engine = new GameEngine(GulfMobileOhioRuntime)
export const masterSeed = '0123456789abcdef0123456789abcdef'

// Invented seats, five at most.
export const SEATS = [
    { id: 'dana', name: 'Dana' },
    { id: 'rhys', name: 'Rhys' },
    { id: 'ann', name: 'Ann' },
    { id: 'tovah', name: 'Tovah' },
    { id: 'imre', name: 'Imre' }
] as const

export function seatIds(playerCount: number): string[] {
    return SEATS.slice(0, playerCount).map((seat) => seat.id)
}

export function createGame(playerCount: number, mapId?: MapId, seed = 11): Game {
    return GulfMobileOhioRuntime.initializer.initializeGame(
        {
            id: 'gulf-mobile-ohio-test',
            typeId: Definition.info.id,
            ownerId: 'owner',
            seed,
            config: mapId === undefined ? {} : { map: mapId },
            players: SEATS.slice(0, playerCount).map((seat) => ({
                id: seat.id,
                name: seat.name,
                isHuman: true,
                status: PlayerStatus.Joined
            }))
        },
        Definition
    )
}

// The seats in turn order as listed: Dana first.
export function freshState(playerCount = 4, mapId?: MapId): HydratedGulfMobileOhioGameState {
    const game = createGame(playerCount, mapId)
    const { initialState } = engine.startGame(game, {
        masterSeed,
        startingPositions: { playerIds: seatIds(playerCount) }
    })
    return new HydratedGulfMobileOhioGameState(initialState)
}
