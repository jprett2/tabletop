import {
    BaseGameInitializer,
    HydratedTurnManager,
    Prng,
    assert,
    assertExists,
    shuffle,
    type Game,
    type GameInitializer,
    type Player,
    type StartingPositionAssignment,
    type UninitializedGameState
} from '@tabletop/common'
import {
    CURRENT_BALKAN_RAILWAYS_REVISION,
    HydratedBalkanRailwaysGameState,
    type BalkanRailwaysGameState
} from '../model/gameState.js'
import {
    HydratedBalkanRailwaysPlayerState,
    type BalkanRailwaysPlayerState
} from '../model/playerState.js'
import { BalkanRailwaysColors } from './colors.js'
import { BalkanRailwaysInfo } from './info.js'
import { MachineState } from './states.js'

export class BalkanRailwaysGameInitializer
    extends BaseGameInitializer<BalkanRailwaysGameState, HydratedBalkanRailwaysGameState>
    implements GameInitializer<BalkanRailwaysGameState, HydratedBalkanRailwaysGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedBalkanRailwaysGameState {
        const { minPlayers, maxPlayers } = BalkanRailwaysInfo.metadata
        const playerCount = game.players.length
        assert(
            playerCount >= minPlayers && playerCount <= maxPlayers,
            `Balkan Railways takes ${minPlayers} to ${maxPlayers} players, not ${playerCount}`
        )

        const prng = new Prng(state.prng)
        const players = this.initializePlayers(game, prng)
        // The seat order is drawn at random; an assigned starting order replaces it after the
        // draw, so the colours match an unassigned game with the same seed.
        const turnManager = HydratedTurnManager.generate(players, prng.random, assignment)
        const orderedPlayers = turnManager.turnOrder.map((playerId) => {
            const player = players.find((candidate) => candidate.playerId === playerId)
            assertExists(player, `No player ${playerId} in the turn order`)
            return player
        })

        const balkanRailwaysGameState: BalkanRailwaysGameState = Object.assign(state, {
            players: orderedPlayers,
            machineState: MachineState.ChoosingAction,
            turnManager,
            balkanRailwaysRevision: CURRENT_BALKAN_RAILWAYS_REVISION
        })

        return new HydratedBalkanRailwaysGameState(balkanRailwaysGameState)
    }

    private initializePlayers(game: Game, prng: Prng): BalkanRailwaysPlayerState[] {
        const colors = [...BalkanRailwaysColors]
        shuffle(colors, prng.random)

        return game.players.map(
            (player: Player, index: number) =>
                new HydratedBalkanRailwaysPlayerState({
                    playerId: player.id,
                    color: colors[index]
                })
        )
    }
}
