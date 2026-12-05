import { Color, Hydratable, PlayerState } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RailroadId } from '../data/railroads.js'

// Sell and Buy Stock: the shares a seat holds, by railroad; a railroad it holds none of is absent.
export type Shares = Type.Static<typeof Shares>
export const Shares = Type.Options(
    Type.Partial(Type.Record(RailroadId, Type.Integer({ minimum: 1 }))),
    {
        additionalProperties: false
    }
)

export type SncfPlayerState = Type.Static<typeof SncfPlayerState>
export const SncfPlayerState = Type.Evaluate(
    Type.Intersect([
        PlayerState,
        Type.Object({
            shares: Shares,
            // How many shares the seat holds, stored so every seat may read it without reading the
            // holdings (rules-interpretations: Public counts are stored).
            shareCount: Type.Integer({ minimum: 0 })
        })
    ])
)

export const SncfPlayerStateValidator = Compile(SncfPlayerState)

export class HydratedSncfPlayerState
    extends Hydratable<typeof SncfPlayerState>
    implements SncfPlayerState
{
    declare playerId: string
    declare color: Color
    declare shares: Shares
    declare shareCount: number

    constructor(data: SncfPlayerState) {
        super(data, SncfPlayerStateValidator)
    }

    sharesOf(railroadId: RailroadId): number {
        return this.shares[railroadId] ?? 0
    }
}
