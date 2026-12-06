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
import { IberianRailwaysPlayerState, HydratedIberianRailwaysPlayerState } from './playerState.js'

export const CURRENT_IBERIAN_RAILWAYS_REVISION = 1

export type IberianRailwaysGameState = Type.Static<typeof IberianRailwaysGameState>
export const IberianRailwaysGameState = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameState, ['players', 'machineState']),
        Type.Object({
            players: Type.Array(IberianRailwaysPlayerState),
            machineState: Type.Enum(MachineState),
            // A state from a later revision than this code knows is refused.
            iberianRailwaysRevision: Type.Integer({
                minimum: 1,
                maximum: CURRENT_IBERIAN_RAILWAYS_REVISION
            })
        })
    ])
)

export const IberianRailwaysGameStateValidator = Compile(IberianRailwaysGameState)

export class HydratedIberianRailwaysGameState
    extends HydratableGameState<typeof IberianRailwaysGameState, HydratedIberianRailwaysPlayerState>
    implements IberianRailwaysGameState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: HydratedIberianRailwaysPlayerState[]
    declare turnManager: HydratedTurnManager
    declare machineState: MachineState
    declare result?: GameResult
    declare winningPlayerIds: string[]
    declare iberianRailwaysRevision: number

    constructor(data: IberianRailwaysGameState) {
        super(data, IberianRailwaysGameStateValidator)
        this.players = data.players.map((player) => new HydratedIberianRailwaysPlayerState(player))
    }
}
