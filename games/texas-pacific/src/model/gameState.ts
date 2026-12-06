import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import {
    GameResult,
    GameState,
    HydratableGameState,
    HydratedTurnManager,
    PrngState,
    type RandomState
} from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import { HydratedTexasPacificPlayerState, TexasPacificPlayerState } from './playerState.js'

export type TexasPacificGameState = Type.Static<typeof TexasPacificGameState>
export const TexasPacificGameState = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameState, ['players', 'machineState']),
        Type.Object({
            players: Type.Array(TexasPacificPlayerState),
            machineState: Type.Enum(MachineState)
        })
    ])
)

export const TexasPacificGameStateValidator = Compile(TexasPacificGameState)

export class HydratedTexasPacificGameState
    extends HydratableGameState<typeof TexasPacificGameState, HydratedTexasPacificPlayerState>
    implements TexasPacificGameState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare protectedPrng?: RandomState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: HydratedTexasPacificPlayerState[]
    declare turnManager: HydratedTurnManager
    declare machineState: MachineState
    declare result?: GameResult
    declare winningPlayerIds: string[]

    constructor(data: TexasPacificGameState) {
        super(data, TexasPacificGameStateValidator)
        this.players = data.players.map((player) => new HydratedTexasPacificPlayerState(player))
    }
}
