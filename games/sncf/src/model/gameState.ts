import {
    GameResult,
    GameState,
    HydratableGameState,
    HydratedTurnManager,
    PrngState
} from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { MachineState } from '../definition/states.js'
import { HydratedSncfPlayerState, SncfPlayerState } from './playerState.js'

export const CURRENT_SNCF_REVISION = 1

export type SncfGameState = Type.Static<typeof SncfGameState>
export const SncfGameState = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameState, ['players', 'machineState']),
        Type.Object({
            players: Type.Array(SncfPlayerState),
            machineState: Type.Enum(MachineState),
            // A state from a later revision than this code knows is refused.
            sncfRevision: Type.Integer({ minimum: 1, maximum: CURRENT_SNCF_REVISION })
        })
    ])
)

export const SncfGameStateValidator = Compile(SncfGameState)

export class HydratedSncfGameState
    extends HydratableGameState<typeof SncfGameState, HydratedSncfPlayerState>
    implements SncfGameState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: HydratedSncfPlayerState[]
    declare turnManager: HydratedTurnManager
    declare machineState: MachineState
    declare result?: GameResult
    declare winningPlayerIds: string[]
    declare sncfRevision: number

    constructor(data: SncfGameState) {
        super(data, SncfGameStateValidator)
        this.players = data.players.map((player) => new HydratedSncfPlayerState(player))
    }
}
