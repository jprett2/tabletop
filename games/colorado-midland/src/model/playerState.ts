import { Color, Hydratable, PlayerState } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ClaimCounts } from '../data/claims.js'

export type ColoradoMidlandPlayerState = Type.Static<typeof ColoradoMidlandPlayerState>
export const ColoradoMidlandPlayerState = Type.Evaluate(
    Type.Intersect([
        PlayerState,
        Type.Object({
            // The true total: the printed track wraps, the score does not.
            vp: Type.Integer({ minimum: 0 }),
            // Claims by district: the claims of a district are alike.
            holdings: ClaimCounts
        })
    ])
)

export const ColoradoMidlandPlayerStateValidator = Compile(ColoradoMidlandPlayerState)

export class HydratedColoradoMidlandPlayerState
    extends Hydratable<typeof ColoradoMidlandPlayerState>
    implements ColoradoMidlandPlayerState
{
    declare playerId: string
    declare color: Color
    declare vp: number
    declare holdings: ClaimCounts

    constructor(data: ColoradoMidlandPlayerState) {
        super(data, ColoradoMidlandPlayerStateValidator)
    }
}
