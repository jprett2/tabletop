import { Color, Hydratable, PlayerState } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'

export type BalkanRailwaysPlayerState = Type.Static<typeof BalkanRailwaysPlayerState>
export const BalkanRailwaysPlayerState = Type.Evaluate(
    Type.Intersect([PlayerState, Type.Object({})])
)

export const BalkanRailwaysPlayerStateValidator = Compile(BalkanRailwaysPlayerState)

export class HydratedBalkanRailwaysPlayerState
    extends Hydratable<typeof BalkanRailwaysPlayerState>
    implements BalkanRailwaysPlayerState
{
    declare playerId: string
    declare color: Color

    constructor(data: BalkanRailwaysPlayerState) {
        super(data, BalkanRailwaysPlayerStateValidator)
    }
}
