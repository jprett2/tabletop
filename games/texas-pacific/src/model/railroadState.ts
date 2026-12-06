import * as Type from 'typebox'
import { RailroadId } from '../components/railroads.js'

export type RailroadState = Type.Static<typeof RailroadState>
export const RailroadState = Type.Object({
    id: Type.Enum(RailroadId),
    treasury: Type.Integer({ minimum: 0 }),
    // The certificates sold, as how many each holder has, keyed by player ID.
    shares: Type.Record(Type.String(), Type.Integer({ minimum: 1 })),
    // The hexes holding the railroad's cubes, its start city first.
    track: Type.Array(Type.String()),
    // The railroad has gone West and is dissolved for good; whether Go West may be declared now,
    // during a Track Decision, is derived from its track instead.
    wentWest: Type.Boolean()
})
