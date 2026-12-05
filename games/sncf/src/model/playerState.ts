import { Color, Hydratable, PlayerState } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'

export type SncfPlayerState = Type.Static<typeof SncfPlayerState>
export const SncfPlayerState = Type.Evaluate(Type.Intersect([PlayerState, Type.Object({})]))

export const SncfPlayerStateValidator = Compile(SncfPlayerState)

export class HydratedSncfPlayerState
    extends Hydratable<typeof SncfPlayerState>
    implements SncfPlayerState
{
    declare playerId: string
    declare color: Color

    constructor(data: SncfPlayerState) {
        super(data, SncfPlayerStateValidator)
    }
}
