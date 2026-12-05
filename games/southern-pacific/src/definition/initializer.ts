import {
    BaseGameInitializer,
    assertExists,
    HydratedTurnManager,
    Prng,
    shuffle,
    type Game,
    type GameInitializer,
    type StartingPositionAssignment,
    type UninitializedGameState
} from '@tabletop/common'
import {
    CURRENT_SOUTHERN_PACIFIC_REVISION,
    HydratedSpGameState,
    type SpGameState
} from '../model/gameState.js'
import { HydratedSpPlayerState } from '../model/playerState.js'
import { SpColors } from './colors.js'
import { MachineState } from './states.js'

export class SpGameInitializer
    extends BaseGameInitializer<SpGameState, HydratedSpGameState>
    implements GameInitializer<SpGameState, HydratedSpGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedSpGameState {
        const prng = new Prng(state.prng)
        const colors = [...SpColors]
        shuffle(colors, prng.random)
        const players = game.players.map(
            (player, index) =>
                new HydratedSpPlayerState({ playerId: player.id, color: colors[index] })
        )
        const turnManager = HydratedTurnManager.generate(players, prng.random, assignment)
        const spState: SpGameState = Object.assign(state, {
            players: turnManager.turnOrder.map((playerId) => {
                const player = players.find((candidate) => candidate.playerId === playerId)
                assertExists(player, `No player ${playerId} in the turn order`)
                return player
            }),
            machineState: MachineState.InitialAuction,
            turnManager,
            southernPacificRevision: CURRENT_SOUTHERN_PACIFIC_REVISION
        })
        return new HydratedSpGameState(spState)
    }
}
