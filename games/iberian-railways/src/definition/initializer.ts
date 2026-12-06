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
    CURRENT_IBERIAN_RAILWAYS_REVISION,
    HydratedIberianRailwaysGameState,
    type IberianRailwaysGameState
} from '../model/gameState.js'
import {
    HydratedIberianRailwaysPlayerState,
    type IberianRailwaysPlayerState
} from '../model/playerState.js'
import { IberianRailwaysColors } from './colors.js'
import { IberianRailwaysInfo } from './info.js'
import { MachineState } from './states.js'

export class IberianRailwaysGameInitializer
    extends BaseGameInitializer<IberianRailwaysGameState, HydratedIberianRailwaysGameState>
    implements GameInitializer<IberianRailwaysGameState, HydratedIberianRailwaysGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedIberianRailwaysGameState {
        const { minPlayers, maxPlayers } = IberianRailwaysInfo.metadata
        const playerCount = game.players.length
        assert(
            playerCount >= minPlayers && playerCount <= maxPlayers,
            `Iberian Railways takes ${minPlayers} to ${maxPlayers} players, not ${playerCount}`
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

        const iberianRailwaysGameState: IberianRailwaysGameState = Object.assign(state, {
            players: orderedPlayers,
            machineState: MachineState.ChoosingAction,
            turnManager,
            iberianRailwaysRevision: CURRENT_IBERIAN_RAILWAYS_REVISION
        })

        return new HydratedIberianRailwaysGameState(iberianRailwaysGameState)
    }

    private initializePlayers(game: Game, prng: Prng): IberianRailwaysPlayerState[] {
        const colors = [...IberianRailwaysColors]
        shuffle(colors, prng.random)

        return game.players.map(
            (player: Player, index: number) =>
                new HydratedIberianRailwaysPlayerState({
                    playerId: player.id,
                    color: colors[index]
                })
        )
    }
}
