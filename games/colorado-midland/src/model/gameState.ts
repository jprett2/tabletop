import {
    GameResult,
    GameState,
    HydratableGameState,
    HydratedTurnManager,
    PrngState
} from '@tabletop/common'
import { ColoradoMidlandPlayerState, HydratedColoradoMidlandPlayerState } from './playerState.js'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { MachineState } from '../definition/states.js'

export const CURRENT_COLORADO_MIDLAND_REVISION = 1

export type ColoradoMidlandGameState = Type.Static<typeof ColoradoMidlandGameState>
export const ColoradoMidlandGameState = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameState, ['players', 'machineState']),
        Type.Object({
            players: Type.Array(ColoradoMidlandPlayerState),
            machineState: Type.Enum(MachineState),
            coloradoMidlandRevision: Type.Number()
        })
    ])
)

export const ColoradoMidlandGameStateValidator = Compile(ColoradoMidlandGameState)

export class HydratedColoradoMidlandGameState
    extends HydratableGameState<typeof ColoradoMidlandGameState, HydratedColoradoMidlandPlayerState>
    implements ColoradoMidlandGameState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: HydratedColoradoMidlandPlayerState[]
    declare turnManager: HydratedTurnManager
    declare machineState: MachineState
    declare coloradoMidlandRevision: number
    declare result?: GameResult
    declare winningPlayerIds: string[]

    constructor(data: ColoradoMidlandGameState) {
        super(data, ColoradoMidlandGameStateValidator)

        this.players = data.players.map((player) => new HydratedColoradoMidlandPlayerState(player))
    }
}
