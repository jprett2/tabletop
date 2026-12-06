import { GameEngine, PlayerStatus, assertExists, type Game } from '@tabletop/common'
import { Definition } from '../definition/definition.js'
import { TexasPacificRuntime } from '../definition/runtime.js'
import { HydratedTexasPacificGameState, type TexasPacificGameState } from '../model/gameState.js'

export const engine = new GameEngine(TexasPacificRuntime)
export const masterSeed = '0123456789abcdef0123456789abcdef'

export const SEATS = ['Dana', 'Rhys', 'Ann', 'Tovah', 'Imre', 'Bea'] as const

export function createGame(count: number, seed = 11): Game {
    return TexasPacificRuntime.initializer.initializeGame(
        {
            id: 'texas-pacific-test',
            typeId: Definition.info.id,
            ownerId: 'owner',
            seed,
            config: {},
            players: SEATS.slice(0, count).map((name) => ({
                id: name.toLowerCase(),
                name,
                isHuman: true,
                status: PlayerStatus.Joined
            }))
        },
        Definition
    )
}

export class Table {
    readonly game: Game
    state: TexasPacificGameState

    constructor(count: number, seed = 11) {
        this.game = createGame(count, seed)
        this.state = engine.startGame(this.game, { masterSeed }).initialState
    }

    get hydrated(): HydratedTexasPacificGameState {
        return new HydratedTexasPacificGameState(structuredClone(this.state))
    }

    seat(index: number): string {
        const playerId = this.state.players[index]?.playerId
        assertExists(playerId, 'No such seat')
        return playerId
    }

    edit(change: (state: HydratedTexasPacificGameState) => void) {
        const hydrated = this.hydrated
        change(hydrated)
        this.state = hydrated.dehydrate()
    }
}

// A railroad's certificates sold, from the holder of each: `holdings(dana, rhys, dana)` is two
// for Dana and one for Rhys.
export function holdings(...playerIds: string[]): Record<string, number> {
    const shares: Record<string, number> = {}
    for (const playerId of playerIds) shares[playerId] = (shares[playerId] ?? 0) + 1
    return shares
}
