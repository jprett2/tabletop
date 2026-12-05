import { GameEngine, PlayerStatus, type Game } from '@tabletop/common'
import { Definition } from '../definition/definition.js'
import { SpRuntime } from '../definition/runtime.js'
import { HydratedSpGameState, type SpGameState } from '../model/gameState.js'

export const SEATS = ['dana', 'rhys', 'ann', 'tovah', 'imre']

export const MASTER_SEED = '0123456789abcdef0123456789abcdef'

const engine = new GameEngine(SpRuntime)

export function createGame(count: number): Game {
    return SpRuntime.initializer.initializeGame(
        {
            id: 'southern-pacific-spec',
            typeId: Definition.info.id,
            ownerId: 'dana',
            config: {},
            players: SEATS.slice(0, count).map((id) => ({
                id,
                name: id[0].toUpperCase() + id.slice(1),
                isHuman: true,
                status: PlayerStatus.Joined
            }))
        },
        Definition
    )
}

export function startGame(count: number, masterSeed: string = MASTER_SEED): SpGameState {
    return engine.startGame(createGame(count), { masterSeed }).initialState
}

export function startHydratedGame(
    count: number,
    masterSeed: string = MASTER_SEED
): HydratedSpGameState {
    return new HydratedSpGameState(startGame(count, masterSeed))
}
