import { Hydratable, PlayerState } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { Color } from '@tabletop/common'

export type ColoradoMidlandPlayerState = Type.Static<typeof ColoradoMidlandPlayerState>
export const ColoradoMidlandPlayerState = Type.Evaluate(
    Type.Intersect([PlayerState, Type.Object({})])
)

export const ColoradoMidlandPlayerStateValidator = Compile(ColoradoMidlandPlayerState)

export class HydratedColoradoMidlandPlayerState
    extends Hydratable<typeof ColoradoMidlandPlayerState>
    implements ColoradoMidlandPlayerState
{
    declare playerId: string
    declare color: Color

    constructor(data: ColoradoMidlandPlayerState) {
        super(data, ColoradoMidlandPlayerStateValidator)
    }
}
