import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { Color, Hydratable, PlayerState } from '@tabletop/common'

export type TexasPacificPlayerState = Type.Static<typeof TexasPacificPlayerState>
export const TexasPacificPlayerState = Type.Evaluate(
    Type.Intersect([
        PlayerState,
        Type.Object({
            cash: Type.Integer({ minimum: 0 }),
            // The Ranch markers the player has taken.
            ranches: Type.Integer({ minimum: 0 })
        })
    ])
)

export const TexasPacificPlayerStateValidator = Compile(TexasPacificPlayerState)

export class HydratedTexasPacificPlayerState
    extends Hydratable<typeof TexasPacificPlayerState>
    implements TexasPacificPlayerState
{
    declare playerId: string
    declare color: Color
    declare cash: number
    declare ranches: number

    constructor(data: TexasPacificPlayerState) {
        super(data, TexasPacificPlayerStateValidator)
    }
}
