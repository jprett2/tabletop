import { Color, Hydratable, PlayerState } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'

export type IberianRailwaysPlayerState = Type.Static<typeof IberianRailwaysPlayerState>
export const IberianRailwaysPlayerState = Type.Evaluate(
    Type.Intersect([PlayerState, Type.Object({})])
)

export const IberianRailwaysPlayerStateValidator = Compile(IberianRailwaysPlayerState)

export class HydratedIberianRailwaysPlayerState
    extends Hydratable<typeof IberianRailwaysPlayerState>
    implements IberianRailwaysPlayerState
{
    declare playerId: string
    declare color: Color

    constructor(data: IberianRailwaysPlayerState) {
        super(data, IberianRailwaysPlayerStateValidator)
    }
}
