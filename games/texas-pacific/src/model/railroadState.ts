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
    wentWest: Type.Boolean()
})
