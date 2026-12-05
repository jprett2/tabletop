import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import {
    GameResult,
    GameState,
    HydratableGameState,
    HydratedRoundManager,
    HydratedTurnManager,
    PrngState,
    RoundManager,
    assertExists,
    type RandomState
} from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import { SP_MAP, type SpMap } from '../maps/map.js'
import type { RailroadId } from '../maps/types.js'
import { ShareAuction } from './auction.js'
import { BullMarket } from './bullMarket.js'
import { Operation } from './operation.js'
import { HydratedSpPlayerState, SpPlayerState } from './playerState.js'
import { BuiltLink, RailroadState } from './railroadState.js'
import { TrackSale } from './sale.js'

export const CURRENT_SOUTHERN_PACIFIC_REVISION = 1

export type SpGameState = Type.Static<typeof SpGameState>
export const SpGameState = Type.Object({
    ...Type.Omit(GameState, ['players', 'machineState']).properties,
    players: Type.Array(SpPlayerState),
    machineState: Type.Enum(MachineState),
    southernPacificRevision: Type.Number(),
    roundManager: RoundManager,
    // In Railroad Order.
    railroads: Type.Array(RailroadState),
    links: Type.Array(BuiltLink),
    // Drawn at setup to open the first initial auction.
    startPlayerId: Type.String(),
    // Absent before the first Bull Market.
    bullMarketHolderId: Type.Optional(Type.String()),
    auction: Type.Optional(ShareAuction),
    operation: Type.Optional(Operation),
    sale: Type.Optional(TrackSale),
    bullMarket: Type.Optional(BullMarket)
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
    declare roundManager: HydratedRoundManager
    declare machineState: MachineState
    declare southernPacificRevision: number
    declare result?: GameResult
    declare winningPlayerIds: string[]
    declare railroads: RailroadState[]
    declare links: BuiltLink[]
    declare startPlayerId: string
    declare bullMarketHolderId?: string
    declare auction?: ShareAuction
    declare operation?: Operation
    declare sale?: TrackSale
    declare bullMarket?: BullMarket

    constructor(data: SpGameState) {
        super(data, SpGameStateValidator)
        this.players = data.players.map((player) => new HydratedSpPlayerState(player))
        this.roundManager = new HydratedRoundManager(data.roundManager)
    }

    get map(): SpMap {
        return SP_MAP
    }

    railroad(railroadId: RailroadId): RailroadState {
        const railroad = this.railroads.find((candidate) => candidate.id === railroadId)
        assertExists(railroad, `Unknown railroad ${railroadId}`)
        return railroad
    }
}
