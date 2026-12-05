import { Color, Hydratable, PlayerState } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'

export type GulfMobileOhioPlayerState = Type.Static<typeof GulfMobileOhioPlayerState>
export const GulfMobileOhioPlayerState = Type.Evaluate(
    Type.Intersect([
        PlayerState,
        Type.Object({
            // The true total: the printed track ends, the score does not.
            vp: Type.Integer({ minimum: 0 })
        })
    ])
)

export const GulfMobileOhioPlayerStateValidator = Compile(GulfMobileOhioPlayerState)

export class HydratedGulfMobileOhioPlayerState
    extends Hydratable<typeof GulfMobileOhioPlayerState>
    implements GulfMobileOhioPlayerState
{
    declare playerId: string
    declare color: Color
    declare vp: number

    constructor(data: GulfMobileOhioPlayerState) {
        super(data, GulfMobileOhioPlayerStateValidator)
    }
}
