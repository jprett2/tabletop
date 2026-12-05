import {
    ActionSource,
    GameEngine,
    assertExists,
    type Game,
    type GameAction
} from '@tabletop/common'
import type { ActionType } from '../definition/actions.js'
import { SpRuntime } from '../definition/runtime.js'
import type { RailroadId } from '../maps/types.js'
import { HydratedSpGameState, type SpGameState } from '../model/gameState.js'
import type { SpPlayerState } from '../model/playerState.js'
import type { RailroadState } from '../model/railroadState.js'
import { MASTER_SEED, SEATS, createGame } from './games.js'

const engine = new GameEngine(SpRuntime)

export type Move = { type: ActionType } & Record<string, unknown>

// A game seated in the order given, the first seat starting, played one action at a time through
// the engine.
export class Table {
    readonly game: Game
    state: SpGameState
    readonly actions: GameAction[] = []
    private moves = 0

    constructor(count: number, seats: readonly string[] = SEATS.slice(0, count)) {
        this.game = createGame(count)
        this.state = engine.startGame(this.game, {
            masterSeed: MASTER_SEED,
            startingPositions: { playerIds: [...seats] }
        }).initialState
    }

    play(playerId: string, move: Move): GameAction[] {
        const action: GameAction = {
            id: `move-${this.moves++}`,
            gameId: this.game.id,
            source: ActionSource.User,
            playerId,
            ...move
        }
        const result = engine.executeCanonicalAction({ game: this.game, state: this.state, action })
        this.state = result.updatedState
        this.actions.push(...result.processedActions)
        return result.processedActions
    }

    validActions(playerId: string): string[] {
        return engine.getValidActionTypesForPlayer(this.game, this.state, playerId)
    }

    get hydrated(): HydratedSpGameState {
        return new HydratedSpGameState(this.state)
    }

    // Replaces the position with one the spec sets up by hand.
    setUp(change: (state: SpGameState) => void) {
        const next = structuredClone(this.state)
        change(next)
        engine.validateCanonicalState(next)
        this.state = next
    }
}

export function playerData(state: SpGameState, playerId: string): SpPlayerState {
    const player = state.players.find((candidate) => candidate.playerId === playerId)
    assertExists(player, `No player ${playerId}`)
    return player
}

export function railroadData(state: SpGameState, railroadId: RailroadId): RailroadState {
    const railroad = state.railroads.find((candidate) => candidate.id === railroadId)
    assertExists(railroad, `No railroad ${railroadId}`)
    return railroad
}
