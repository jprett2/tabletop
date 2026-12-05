import * as Type from 'typebox'
import { RailroadId } from '../maps/types.js'

export type RailroadState = Type.Static<typeof RailroadState>
export const RailroadState = Type.Object({
    id: Type.Enum(RailroadId),
    treasury: Type.Number(),
    // One entry per sold share, naming the player who holds it; the order means nothing.
    owners: Type.Array(Type.String()),
    // Who holds the President's share, absent until it is sold: share counts alone cannot say,
    // since a tie keeps the President.
    presidentId: Type.Optional(Type.String())
})

export type BuiltLink = Type.Static<typeof BuiltLink>
export const BuiltLink = Type.Object({
    linkId: Type.String(),
    railroadId: Type.Enum(RailroadId)
})
