import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { Color, Hydratable, PlayerState } from '@tabletop/common'

export type SpPlayerState = Type.Static<typeof SpPlayerState>
export const SpPlayerState = Type.Evaluate(
    Type.Intersect([PlayerState, Type.Object({ cash: Type.Number() })])
)

export const SpPlayerStateValidator = Compile(SpPlayerState)

export class HydratedSpPlayerState
    extends Hydratable<typeof SpPlayerState>
    implements SpPlayerState
{
    declare playerId: string
    declare color: Color
    declare cash: number

    constructor(data: SpPlayerState) {
        super(data, SpPlayerStateValidator)
    }
}
