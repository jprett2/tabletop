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
import { HydratedSpPlayerState, SpPlayerState } from './playerState.js'

export const CURRENT_SOUTHERN_PACIFIC_REVISION = 1

export type SpGameState = Type.Static<typeof SpGameState>
export const SpGameState = Type.Object({
    ...Type.Omit(GameState, ['players', 'machineState']).properties,
    players: Type.Array(SpPlayerState),
    machineState: Type.Enum(MachineState),
    southernPacificRevision: Type.Number()
})

export const SpGameStateValidator = Compile(SpGameState)

export class HydratedSpGameState
    extends HydratableGameState<typeof SpGameState, HydratedSpPlayerState>
    implements SpGameState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare protectedPrng?: RandomState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: HydratedSpPlayerState[]
    declare turnManager: HydratedTurnManager
    declare machineState: MachineState
    declare southernPacificRevision: number
    declare result?: GameResult
    declare winningPlayerIds: string[]

    constructor(data: SpGameState) {
        super(data, SpGameStateValidator)
        this.players = data.players.map((player) => new HydratedSpPlayerState(player))
    }
}
