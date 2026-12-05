import {
    GameResult,
    GameState,
    HydratableGameState,
    HydratedTurnManager,
    PrngState
} from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { MapId } from '../data/maps.js'
import { MachineState } from '../definition/states.js'
import { GulfMobileOhioPlayerState, HydratedGulfMobileOhioPlayerState } from './playerState.js'

// A state from a later revision than this code knows is refused.
export const CURRENT_GULF_MOBILE_OHIO_REVISION = 1

export type GulfMobileOhioGameState = Type.Static<typeof GulfMobileOhioGameState>
export const GulfMobileOhioGameState = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameState, ['players', 'machineState']),
        Type.Object({
            players: Type.Array(GulfMobileOhioPlayerState),
            machineState: Type.Enum(MachineState),
            gulfMobileOhioRevision: Type.Integer({
                minimum: 1,
                maximum: CURRENT_GULF_MOBILE_OHIO_REVISION
            }),
            mapId: MapId
        })
    ])
)

export const GulfMobileOhioGameStateValidator = Compile(GulfMobileOhioGameState)

export class HydratedGulfMobileOhioGameState
    extends HydratableGameState<typeof GulfMobileOhioGameState, HydratedGulfMobileOhioPlayerState>
    implements GulfMobileOhioGameState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: HydratedGulfMobileOhioPlayerState[]
    declare turnManager: HydratedTurnManager
    declare machineState: MachineState
    declare result?: GameResult
    declare winningPlayerIds: string[]
    declare gulfMobileOhioRevision: number
    declare mapId: MapId

    constructor(data: GulfMobileOhioGameState) {
        super(data, GulfMobileOhioGameStateValidator)
        this.players = data.players.map((player) => new HydratedGulfMobileOhioPlayerState(player))
    }
}
