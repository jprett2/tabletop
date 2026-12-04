import {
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
    CURRENT_COLORADO_MIDLAND_REVISION,
    HydratedColoradoMidlandGameState,
    type ColoradoMidlandGameState
} from '../model/gameState.js'
import {
    HydratedColoradoMidlandPlayerState,
    type ColoradoMidlandPlayerState
} from '../model/playerState.js'
import { ColoradoMidlandColors } from './colors.js'
import { MachineState } from './states.js'

export class ColoradoMidlandGameInitializer
    extends BaseGameInitializer<ColoradoMidlandGameState, HydratedColoradoMidlandGameState>
    implements GameInitializer<ColoradoMidlandGameState, HydratedColoradoMidlandGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedColoradoMidlandGameState {
        const prng = new Prng(state.prng)
        const players = this.initializePlayers(game, prng)
        const turnManager = HydratedTurnManager.generate(players, prng.random, assignment)
        const orderedPlayers = turnManager.turnOrder
            .map((playerId) => players.find((player) => player.playerId === playerId))
            .filter((player): player is ColoradoMidlandPlayerState => player !== undefined)

        const coloradoMidlandGameState: ColoradoMidlandGameState = Object.assign(state, {
            players: orderedPlayers,
            machineState: MachineState.ChoosingFirstRailroad,
            turnManager,
            coloradoMidlandRevision: CURRENT_COLORADO_MIDLAND_REVISION
        })

        return new HydratedColoradoMidlandGameState(coloradoMidlandGameState)
    }

    private initializePlayers(game: Game, prng: Prng): ColoradoMidlandPlayerState[] {
        const colors = [...ColoradoMidlandColors]
        shuffle(colors, prng.random)

        return game.players.map(
            (player: Player, index: number) =>
                new HydratedColoradoMidlandPlayerState({
                    playerId: player.id,
                    color: colors[index]
                })
        )
    }
}
