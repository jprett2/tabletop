import {
    GameResult,
    GameState,
    HydratableGameState,
    HydratedTurnManager,
    PassableBidding,
    PrngState,
    SimpleAuction,
    assertExists
} from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import type { BoardMap } from '../data/boardMap.js'
import { RailroadColour } from '../data/colours.js'
import { HexId } from '../data/hexes.js'
import { CityId, RailroadId } from '../data/ids.js'
import { MapId } from '../data/maps.js'
import { MachineState } from '../definition/states.js'
import { playedBoard } from './boards.js'
import { GulfMobileOhioPlayerState, HydratedGulfMobileOhioPlayerState } from './playerState.js'

// A state from a later revision than this code knows is refused.
export const CURRENT_GULF_MOBILE_OHIO_REVISION = 1

// The railroads with a cube in each hex, in placement order; a railroad has one cube in a hex at
// most (rules-interpretations: One cube per railroad per hex).
export type Track = Type.Static<typeof Track>
export const Track = Type.Record(HexId, Type.Array(RailroadId, { minItems: 1, uniqueItems: true }))

// A railroad not yet available, available to charter, or chartered. A chartered railroad holds the
// colour it took, whose cube lies on its Charter share, and, once chosen, its home city.
export type RailroadState = Type.Static<typeof RailroadState>
export const RailroadState = Type.Union([
    Type.Object({ status: Type.Literal('unavailable') }),
    Type.Object({ status: Type.Literal('available') }),
    Type.Object({
        status: Type.Literal('chartered'),
        colour: RailroadColour,
        homeCityId: Type.Optional(CityId)
    })
])

export type RailroadStates = Type.Static<typeof RailroadStates>
export const RailroadStates = Type.Partial(Type.Record(RailroadId, RailroadState))

// A railroad's two shares: who holds the Charter and who the Common, each unsold until held, and
// whether the Charter lies on its $3 side.
export type ShareState = Type.Static<typeof ShareState>
export const ShareState = Type.Object({
    charterHolderId: Type.Optional(Type.String()),
    commonHolderId: Type.Optional(Type.String()),
    charterFlipped: Type.Boolean()
})

export type ShareStates = Type.Static<typeof ShareStates>
export const ShareStates = Type.Partial(Type.Record(RailroadId, ShareState))

export const SHARE_KINDS = ['charter', 'common'] as const

export const ShareKind = Type.Enum(SHARE_KINDS)
export type ShareKind = Type.Static<typeof ShareKind>

// The share in the Current Auction box and its bidding.
export type ShareAuction = Type.Static<typeof ShareAuction>
export const ShareAuction = Type.Object({
    railroadId: RailroadId,
    share: ShareKind,
    bidding: SimpleAuction
})

export const BUILD_KINDS = ['charter', 'common', 'presidential'] as const

export const BuildKind = Type.Enum(BUILD_KINDS)
export type BuildKind = Type.Static<typeof BuildKind>

// A build in progress: the player placing the cubes, who scores them; the railroad; the winning bid
// still unspent for a charter or Common share build (a presidential build pays from the President's
// cash); and the cubes placed so far. A charter build must reach a second city, read from the track.
export type Building = Type.Static<typeof Building>
export const Building = Type.Object({
    kind: BuildKind,
    playerId: Type.String(),
    railroadId: RailroadId,
    treasury: Type.Optional(Type.Integer({ minimum: 0 })),
    cubesPlaced: Type.Integer({ minimum: 0 })
})

function treasuryFitsBuild(building: Building | undefined): boolean {
    return (
        building === undefined ||
        (building.kind === 'presidential') === (building.treasury === undefined)
    )
}

function keyedBy(record: object, ids: readonly string[]): boolean {
    const keys = Object.keys(record)
    return keys.length === ids.length && ids.every((id) => keys.includes(id))
}

function railroadsOfTheMap(mapId: MapId, railroads: RailroadStates, shares: ShareStates): boolean {
    const mapRailroadIds = playedBoard(mapId).railroads.map((railroad) => railroad.id)
    return keyedBy(railroads, mapRailroadIds) && keyedBy(shares, mapRailroadIds)
}

// How a turn ended: a Pass or a cancelled charter, a completed Charter a Railroad action, or any
// other completed action.
export const TURN_ENDS = ['passed', 'charter-completed', 'completed'] as const
export const TurnEnd = Type.Enum(TURN_ENDS)
export type TurnEnd = Type.Static<typeof TurnEnd>

export type GulfMobileOhioGameState = Type.Static<typeof GulfMobileOhioGameState>
export const GulfMobileOhioGameState = Type.Refine(
    Type.Refine(
        Type.Evaluate(
            Type.Intersect([
                Type.Omit(GameState, ['players', 'machineState']),
                Type.Object({
                    players: Type.Array(GulfMobileOhioPlayerState),
                    machineState: Type.Enum(MachineState),
                    gulfMobileOhioRevision: Type.Integer({
                        minimum: 1,
                        maximum: CURRENT_GULF_MOBILE_OHIO_REVISION
                    }),
                    mapId: MapId,
                    track: Track,
                    railroads: RailroadStates,
                    shares: ShareStates,
                    // The Common Share Sale marker: Start (0), 1 or 2.
                    saleMarker: Type.Integer({ minimum: 0, maximum: 2 }),
                    // Pass actions taken in a row; as many as there are players end the game.
                    consecutivePasses: Type.Integer({ minimum: 0 }),
                    // How the open turn ended, held from its end until the next turn opens, and
                    // kept once it ends the game: the end of the game is judged on it.
                    turnEnd: Type.Optional(TurnEnd),
                    auction: Type.Optional(ShareAuction),
                    building: Type.Optional(Building),
                    // The game's first action must charter the map's forced railroad, until taken.
                    firstCharterForced: Type.Boolean(),
                    // The railroad a map's random draw added to the starting set at setup.
                    extraStarterId: Type.Optional(RailroadId)
                })
            ])
        ),
        (state) => railroadsOfTheMap(state.mapId, state.railroads, state.shares),
        'the railroads and shares are those of the game’s map, each once'
    ),
    (state) => treasuryFitsBuild(state.building),
    'a charter or Common share build has a treasury, a presidential build none'
)

export const GulfMobileOhioGameStateValidator = Compile(GulfMobileOhioGameState)

// What the rules on the board read: the track, the railroads' colours, and which railroad, if any,
// a random draw added to the starting set.
export type BoardPosition = Pick<GulfMobileOhioGameState, 'track' | 'railroads' | 'extraStarterId'>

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
    declare track: Track
    declare railroads: RailroadStates
    declare shares: ShareStates
    declare saleMarker: number
    declare consecutivePasses: number
    declare turnEnd?: TurnEnd
    declare auction?: ShareAuction
    declare building?: Building
    declare firstCharterForced: boolean
    declare extraStarterId?: RailroadId

    constructor(data: GulfMobileOhioGameState) {
        super(data, GulfMobileOhioGameStateValidator)
        this.players = data.players.map((player) => new HydratedGulfMobileOhioPlayerState(player))
    }

    // Not part of the state: the board the game is played on, read from its map each time.
    get board(): BoardMap {
        return playedBoard(this.mapId)
    }

    // The bidding on the share in the Current Auction box.
    bidding(): PassableBidding {
        assertExists(this.auction, 'No share is up for auction')
        return new PassableBidding(this.auction.bidding)
    }
}
