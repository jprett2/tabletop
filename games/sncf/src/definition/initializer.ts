import {
    assert,
    assertExists,
    BaseGameInitializer,
    HydratedTurnManager,
    Prng,
    shuffle,
    type Game,
    type GameInitializer,
    type Player,
    type StartingPositionAssignment,
    type UninitializedGameState
} from '@tabletop/common'
import {
    CURRENT_SNCF_REVISION,
    HydratedSncfGameState,
    type SncfGameState
} from '../model/gameState.js'
import { HydratedSncfPlayerState, type SncfPlayerState } from '../model/playerState.js'
import { RAILROAD_FREE_SEAT_COLORS, SIXTH_SEAT_COLOR } from './colors.js'
import { SncfInfo } from './info.js'
import { MachineState } from './states.js'

export class SncfGameInitializer
    extends BaseGameInitializer<SncfGameState, HydratedSncfGameState>
    implements GameInitializer<SncfGameState, HydratedSncfGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedSncfGameState {
        // Setup: the opening draw and stock limit tables cover three to six players.
        const { minPlayers, maxPlayers } = SncfInfo.metadata
        const playerCount = game.players.length
        assert(
            playerCount >= minPlayers && playerCount <= maxPlayers,
            `SNCF takes ${minPlayers} to ${maxPlayers} players, not ${playerCount}`
        )

        const prng = new Prng(state.prng)
        const players = this.initializePlayers(game, prng)
        const turnManager = HydratedTurnManager.generate(players, prng.random, assignment)
        const orderedPlayers = turnManager.turnOrder.map((playerId) => {
            const player = players.find((candidate) => candidate.playerId === playerId)
            assertExists(player, `No player ${playerId} in the turn order`)
            return player
        })

        const sncfGameState: SncfGameState = Object.assign(state, {
            players: orderedPlayers,
            machineState: MachineState.ChoosingAction,
            turnManager,
            sncfRevision: CURRENT_SNCF_REVISION
        })

        return new HydratedSncfGameState(sncfGameState)
    }

    private initializePlayers(game: Game, prng: Prng): SncfPlayerState[] {
        const colors = [...RAILROAD_FREE_SEAT_COLORS]
        shuffle(colors, prng.random)
        colors.push(SIXTH_SEAT_COLOR)

        return game.players.map(
            (player: Player, index: number) =>
                new HydratedSncfPlayerState({
                    playerId: player.id,
                    color: colors[index]
                })
        )
    }
}
