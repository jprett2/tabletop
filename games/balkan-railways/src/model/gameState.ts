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
import { BalkanRailwaysPlayerState, HydratedBalkanRailwaysPlayerState } from './playerState.js'

export const CURRENT_BALKAN_RAILWAYS_REVISION = 1

export type BalkanRailwaysGameState = Type.Static<typeof BalkanRailwaysGameState>
export const BalkanRailwaysGameState = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameState, ['players', 'machineState']),
        Type.Object({
            players: Type.Array(BalkanRailwaysPlayerState),
            machineState: Type.Enum(MachineState),
            // A state from a later revision than this code knows is refused.
            balkanRailwaysRevision: Type.Integer({
                minimum: 1,
                maximum: CURRENT_BALKAN_RAILWAYS_REVISION
            })
        })
    ])
)

export const BalkanRailwaysGameStateValidator = Compile(BalkanRailwaysGameState)

export class HydratedBalkanRailwaysGameState
    extends HydratableGameState<typeof BalkanRailwaysGameState, HydratedBalkanRailwaysPlayerState>
    implements BalkanRailwaysGameState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: HydratedBalkanRailwaysPlayerState[]
    declare turnManager: HydratedTurnManager
    declare machineState: MachineState
    declare result?: GameResult
    declare winningPlayerIds: string[]
    declare balkanRailwaysRevision: number

    constructor(data: BalkanRailwaysGameState) {
        super(data, BalkanRailwaysGameStateValidator)
        this.players = data.players.map((player) => new HydratedBalkanRailwaysPlayerState(player))
    }
}
