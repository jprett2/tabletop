import {
    BaseGameInitializer,
    HydratedTurnManager,
    Prng,
    assertExists,
    shuffle,
    type Game,
    type GameInitializer,
    type StartingPositionAssignment,
    type UninitializedGameState
} from '@tabletop/common'
import { HydratedTexasPacificGameState, type TexasPacificGameState } from '../model/gameState.js'
import { HydratedTexasPacificPlayerState } from '../model/playerState.js'
import { TexasPacificColors } from './colors.js'
import { MachineState } from './states.js'

export class TexasPacificGameInitializer
    extends BaseGameInitializer<TexasPacificGameState, HydratedTexasPacificGameState>
    implements GameInitializer<TexasPacificGameState, HydratedTexasPacificGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedTexasPacificGameState {
        const prng = new Prng(state.prng)
        const colors = [...TexasPacificColors]
        shuffle(colors, prng.random)
        const players = game.players.map(
            (player, index) =>
                new HydratedTexasPacificPlayerState({ playerId: player.id, color: colors[index] })
        )
        const turnManager = HydratedTurnManager.generate(players, prng.random, assignment)
        const texasPacificState: TexasPacificGameState = Object.assign(state, {
            players: turnManager.turnOrder.map((playerId) => {
                const player = players.find((candidate) => candidate.playerId === playerId)
                assertExists(player, `No player ${playerId} in the seat order`)
                return player
            }),
            machineState: MachineState.ShareBidding,
            turnManager
        })
        return new HydratedTexasPacificGameState(texasPacificState)
    }
}
