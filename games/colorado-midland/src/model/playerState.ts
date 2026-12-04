import { Color, Hydratable, PlayerState } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ClaimId } from '../data/claims.js'

export type ColoradoMidlandPlayerState = Type.Static<typeof ColoradoMidlandPlayerState>
export const ColoradoMidlandPlayerState = Type.Evaluate(
    Type.Intersect([
        PlayerState,
        Type.Object({
            // The true total: the printed track wraps, the score does not.
            vp: Type.Integer({ minimum: 0 }),
            holdings: Type.Array(ClaimId, { uniqueItems: true })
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
    declare holdings: ClaimId[]

    constructor(data: ColoradoMidlandPlayerState) {
        super(data, ColoradoMidlandPlayerStateValidator)
    }
}
