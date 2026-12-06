import { Color, Hydratable, PlayerState } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ActionSpace, ActionSpaceSchema } from '../data/actionSpaces.js'
import { RULE_TABLES } from '../data/ruleTables.js'

export type IberianRailwaysPlayerState = Type.Static<typeof IberianRailwaysPlayerState>
export const IberianRailwaysPlayerState = Type.Evaluate(
    Type.Intersect([
        PlayerState,
        Type.Object({
            // Money comes only from loans, so cash is never negative.
            cash: Type.Integer({ minimum: 0 }),
            loans: Type.Integer({ minimum: 0, maximum: RULE_TABLES.maxLoans }),
            income: Type.Integer({ minimum: 0 }),
            // The cubes on the Income track: one from setup, one more past each further band, taken
            // from the supply, so at most every cube not on the Loans track.
            incomeMarkers: Type.Integer({
                minimum: RULE_TABLES.startingIncomeMarkers,
                maximum: RULE_TABLES.cubesPerPlayer - RULE_TABLES.loanTrackCubes
            }),
            // The box holding the player's locomotive, which may not be chosen next.
            lastAction: ActionSpaceSchema,
            paidOffThisTurn: Type.Boolean()
        })
    ])
)

export const IberianRailwaysPlayerStateValidator = Compile(IberianRailwaysPlayerState)

export class HydratedIberianRailwaysPlayerState
    extends Hydratable<typeof IberianRailwaysPlayerState>
    implements IberianRailwaysPlayerState
{
    declare playerId: string
    declare color: Color
    declare cash: number
    declare loans: number
    declare income: number
    declare incomeMarkers: number
    declare lastAction: ActionSpace
    declare paidOffThisTurn: boolean

    constructor(data: IberianRailwaysPlayerState) {
        super(data, IberianRailwaysPlayerStateValidator)
    }

    get interestDue(): number {
        return RULE_TABLES.interestByLoans[this.loans]
    }

    // At the most loans a player builds no track and buys no Business Interest.
    get isInsolvent(): boolean {
        return this.loans >= RULE_TABLES.maxLoans
    }
}
