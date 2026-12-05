import {
    GameResult,
    GameState,
    HydratableGameState,
    HydratedRoundManager,
    HydratedTurnManager,
    PrngState,
    RoundManager
} from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ClaimCounts } from '../data/claims.js'
import { DistrictId } from '../data/coloradoMap.js'
import { HexId } from '../data/hexes.js'
import { isPlayerCount, MINE_TRACK_LENGTH } from '../data/playerCounts.js'
import { MAX_COLOUR_GROUPS_PER_RAILROAD, RailroadId } from '../data/railroads.js'
import { BUILD_POINTS } from '../data/terrain.js'
import { MachineState } from '../definition/states.js'
import { ColoradoMidlandPlayerState, HydratedColoradoMidlandPlayerState } from './playerState.js'

// A state from a later revision than this code knows is refused.
export const CURRENT_COLORADO_MIDLAND_REVISION = 1

// The railroads with a cube in each hex, in placement order; a large railroad is one entry.
export type Track = Type.Static<typeof Track>
export const Track = Type.Record(HexId, Type.Array(RailroadId, { minItems: 1, uniqueItems: true }))

// A started railroad and the colour groups it holds, the one it started with first.
export type StartedRailroad = Type.Static<typeof StartedRailroad>
export const StartedRailroad = Type.Object({
    id: RailroadId,
    groups: Type.Array(RailroadId, {
        minItems: 1,
        maxItems: MAX_COLOUR_GROUPS_PER_RAILROAD,
        uniqueItems: true
    })
})

// A mine on the Mine Track: a claim of a district with its owner's cube; `scored` marks it as
// scoring this round, for the closing step. `mineId` is given when the claim is placed and kept
// while the mine moves up the track, so an action names the mine itself
// (rules-interpretations: A mine named by its id). `claimNumber` says which of its district's cards
// it is, for the card's name (rules-interpretations: Claim names).
export type MineOnTrack = Type.Static<typeof MineOnTrack>
export const MineOnTrack = Type.Object({
    mineId: Type.String({ minLength: 1 }),
    districtId: DistrictId,
    claimNumber: Type.Integer({ minimum: 1 }),
    playerId: Type.String(),
    scored: Type.Boolean()
})

// Position 1 first; an empty position is null.
export type MineTrackPosition = Type.Static<typeof MineTrackPosition>
export const MineTrackPosition = Type.Union([MineOnTrack, Type.Null()])

// A Replacement Order box: the player who refills, and the position their refill fills.
export type ReplacementBox = Type.Static<typeof ReplacementBox>
export const ReplacementBox = Type.Object({
    playerId: Type.String(),
    // Counted from the top, 0 for position 1.
    position: Type.Integer({ minimum: 0 })
})

export function emptyMineTrack(length: number): MineTrackPosition[] {
    return Array.from({ length }, (): MineTrackPosition => null)
}

export const END_TRIGGERS = [
    'sixty-vp',
    'empty-holdings',
    'could-not-spend',
    'every-district-reached'
] as const

export const EndTrigger = Type.Enum(END_TRIGGERS)
export type EndTrigger = Type.Static<typeof EndTrigger>

// The one end condition a round records when it is met, as the position at the round's end does not
// show it; the end check reads the others from that position.
export const RECORDED_END_TRIGGERS = ['could-not-spend'] as const satisfies readonly EndTrigger[]

export const RecordedEndTrigger = Type.Enum(RECORDED_END_TRIGGERS)
export type RecordedEndTrigger = Type.Static<typeof RecordedEndTrigger>

export type BuildingTurn = Type.Static<typeof BuildingTurn>
export const BuildingTurn = Type.Object({
    pointsLeft: Type.Integer({ minimum: 0, maximum: BUILD_POINTS })
})

function railroadsNamedByFirstGroup(railroads: readonly StartedRailroad[]): boolean {
    return railroads.every((railroad) => railroad.groups[0] === railroad.id)
}

function mineTrackFitsPlayerCount(playerCount: number, mineTrack: readonly unknown[]): boolean {
    return isPlayerCount(playerCount) && mineTrack.length === MINE_TRACK_LENGTH[playerCount]
}

function minesNamedOnce(mineTrack: readonly MineTrackPosition[]): boolean {
    const mineIds = mineTrack.flatMap((position) => (position === null ? [] : [position.mineId]))
    return new Set(mineIds).size === mineIds.length
}

export type ColoradoMidlandGameState = Type.Static<typeof ColoradoMidlandGameState>
export const ColoradoMidlandGameState = Type.Refine(
    Type.Refine(
        Type.Evaluate(
            Type.Intersect([
                Type.Omit(GameState, ['players', 'machineState']),
                Type.Object({
                    players: Type.Array(ColoradoMidlandPlayerState),
                    machineState: Type.Enum(MachineState),
                    coloradoMidlandRevision: Type.Integer({
                        minimum: 1,
                        maximum: CURRENT_COLORADO_MIDLAND_REVISION
                    }),
                    roundManager: RoundManager,
                    track: Track,
                    railroads: Type.Array(StartedRailroad),
                    // Railroads whose takeover of another colour group was declined; declining is final.
                    declinedTakeover: Type.Array(RailroadId, { uniqueItems: true }),
                    mineTrack: Type.Array(MineTrackPosition),
                    // This round's refills, in order; empty outside the end of a round.
                    replacementOrder: Type.Array(ReplacementBox),
                    setAside: ClaimCounts,
                    discards: ClaimCounts,
                    building: Type.Optional(BuildingTurn),
                    // End conditions met during this round that the position at its end does not
                    // show, checked when the round ends: a Build that could not spend its points.
                    endTriggers: Type.Array(RecordedEndTrigger, { uniqueItems: true })
                })
            ])
        ),
        (state) => railroadsNamedByFirstGroup(state.railroads),
        'a railroad is named by the first colour group it holds'
    ),
    (state) =>
        mineTrackFitsPlayerCount(state.players.length, state.mineTrack) &&
        minesNamedOnce(state.mineTrack),
    'the Mine Track has three positions per player, each mine on it with an id of its own'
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
    declare result?: GameResult
    declare winningPlayerIds: string[]
    declare coloradoMidlandRevision: number
    declare roundManager: HydratedRoundManager
    declare track: Track
    declare railroads: StartedRailroad[]
    declare declinedTakeover: RailroadId[]
    declare mineTrack: MineTrackPosition[]
    declare replacementOrder: ReplacementBox[]
    declare setAside: ClaimCounts
    declare discards: ClaimCounts
    declare building?: BuildingTurn
    declare endTriggers: RecordedEndTrigger[]

    constructor(data: ColoradoMidlandGameState) {
        super(data, ColoradoMidlandGameStateValidator)
        this.players = data.players.map((player) => new HydratedColoradoMidlandPlayerState(player))
        this.roundManager = new HydratedRoundManager(data.roundManager)
    }
}
