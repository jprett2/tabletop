import { GameEngine, PlayerStatus, type Game } from '@tabletop/common'
import { Definition } from '../definition/definition.js'
import { ColoradoMidlandRuntime } from '../definition/runtime.js'
import { HydratedColoradoMidlandGameState } from '../model/gameState.js'

export const engine = new GameEngine(ColoradoMidlandRuntime)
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

export function createGame(playerCount: number, seed = 11): Game {
    return ColoradoMidlandRuntime.initializer.initializeGame(
        {
            id: 'colorado-midland-test',
            typeId: Definition.info.id,
            ownerId: 'owner',
            seed,
            config: {},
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
export function freshState(playerCount = 4): HydratedColoradoMidlandGameState {
    const game = createGame(playerCount)
    const { initialState } = engine.startGame(game, {
        masterSeed,
        startingPositions: { playerIds: seatIds(playerCount) }
    })
    return new HydratedColoradoMidlandGameState(initialState)
}
