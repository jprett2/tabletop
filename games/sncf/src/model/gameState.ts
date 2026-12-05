import {
    GameResult,
    GameState,
    HydratableGameState,
    HydratedTurnManager,
    PrngState,
    Visibility
} from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { BUILD_LIMIT } from '../data/limits.js'
import { MAP_KEY_OF, MapId } from '../data/maps.js'
import { CUBES_PER_RAILROAD, MARKERS_PER_RAILROAD, RailroadId } from '../data/railroads.js'
import { MachineState } from '../definition/states.js'
import { HydratedSncfPlayerState, SncfPlayerState } from './playerState.js'

// A state from a later revision than this code knows is refused.
export const CURRENT_SNCF_REVISION = 1

// A track key reads as a hex id of either map; the state's refinement keeps it to the state's map.
// One key pattern for both maps lets a track written with `HexId` keys take the record's value type.
const TrackHexId = Type.TemplateLiteral([
    Type.Literal('hex.'),
    Type.String(),
    Type.Literal('.'),
    Type.Number(),
    Type.Literal('-'),
    Type.Number()
])

// Build Railroad Track: the railroads with a cube in each hex, in placement order; a railroad never
// has two cubes in one hex, and no hex holds more than two railroads.
export type Track = Type.Static<typeof Track>
export const Track = Type.Record(
    TrackHexId,
    Type.Array(RailroadId, { minItems: 1, maxItems: 2, uniqueItems: true })
)

// The cubes in each railroad's box: all but its marker at most (rules-interpretations: Cubes).
// Stored, so every seat may read it without reading the holdings (rules-interpretations: Public
// counts are stored).
export type Boxes = Type.Static<typeof Boxes>
export const Boxes = Type.Record(
    RailroadId,
    Type.Integer({ minimum: 0, maximum: CUBES_PER_RAILROAD - MARKERS_PER_RAILROAD })
)

// Build Railroad Track: each railroad's victory points, raised as it enters cities.
export type Points = Type.Static<typeof Points>
export const Points = Type.Record(RailroadId, Type.Integer({ minimum: 0 }))

// Build Railroad Track: the railroad building this turn and the track it has placed so far.
export type BuildingTurn = Type.Static<typeof BuildingTurn>
export const BuildingTurn = Type.Object({
    railroadId: RailroadId,
    placed: Type.Integer({ minimum: 0, maximum: BUILD_LIMIT })
})

// Sell and Buy Stock: the railroad sold this turn, which the buy may not take.
export type Trade = Type.Static<typeof Trade>
export const Trade = Type.Object({
    soldRailroadId: RailroadId
})

// Track lies only in hexes of the state's map: each key carries the map's key.
function tracksOnlyMapHexes(mapId: MapId, track: Readonly<Record<string, unknown>>): boolean {
    const prefix = `hex.${MAP_KEY_OF[mapId]}.`
    return Object.keys(track).every((hexId) => hexId.startsWith(prefix))
}

// The state's fields, before the refinement both representations share.
const SncfGameStateFields = Type.Object({
    ...GameState.properties,
    players: Type.Array(SncfPlayerState),
    machineState: Type.Enum(MachineState),
    sncfRevision: Type.Integer({ minimum: 1, maximum: CURRENT_SNCF_REVISION }),
    mapId: MapId,
    track: Track,
    boxes: Boxes,
    points: Points,
    building: Type.Optional(BuildingTurn),
    trade: Type.Optional(Trade)
})

export type SncfGameState = Type.Static<typeof SncfGameState>
export const SncfGameState = Type.Refine(
    SncfGameStateFields,
    (state) => tracksOnlyMapHexes(state.mapId, state.track),
    'track lies only in hexes of the map'
)

export const SncfGameStateValidator = Compile(SncfGameState)

// The state as a seat or a spectator sees it: the canonical state less the holdings it may not see.
// Hydration takes either. The projection is taken of the fields, as the projected type does not
// pass through a refinement, and refined again.
export const SncfProjectedState = Type.Refine(
    Visibility.createProjectionSchema(SncfGameStateFields),
    (state) => tracksOnlyMapHexes(state.mapId, state.track),
    'track lies only in hexes of the map'
)
export type SncfProjectedState = Type.Static<typeof SncfProjectedState>
const SncfProjectedStateValidator = Compile(SncfProjectedState)

export class HydratedSncfGameState
    extends HydratableGameState<typeof SncfProjectedState, HydratedSncfPlayerState>
    implements SncfProjectedState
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
    declare mapId: MapId
    declare track: Track
    declare boxes: Boxes
    declare points: Points
    declare building?: BuildingTurn
    declare trade?: Trade

    constructor(data: SncfProjectedState) {
        super(data, SncfProjectedStateValidator)
        this.players = data.players.map((player) => new HydratedSncfPlayerState(player))
    }
}
