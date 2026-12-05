import { GameAction, HydratableAction, assert, type MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { BALKAN_MAP } from '../data/balkanMap.js'
import { ActionType } from '../definition/actions.js'
import {
    RailwayRef,
    type HydratedBalkanRailwaysGameState,
    type Railway
} from '../model/gameState.js'
import { loansAfterForgiving } from '../rules/money.js'
import { railwayAt, routePayout, routeRefusal } from '../rules/orientExpress.js'
import { RoundNumber } from './round.js'

export type OrientExpressGain = Type.Static<typeof OrientExpressGain>
export const OrientExpressGain = Type.Object({
    playerId: Type.String(),
    railways: Type.Integer({ minimum: 1 }),
    // What income rose by, after the cap.
    incomeGained: Type.Integer({ minimum: 0 }),
    incomeMarkersTaken: Type.Integer({ minimum: 0 })
})

export type ChooseOrientExpressRouteMetadata = Type.Static<typeof ChooseOrientExpressRouteMetadata>
export const ChooseOrientExpressRouteMetadata = Type.Object({
    round: RoundNumber,
    gains: Type.Array(OrientExpressGain),
    loanForgiven: Type.Boolean()
})

export type ChooseOrientExpressRoute = Type.Static<typeof ChooseOrientExpressRoute>
export const ChooseOrientExpressRoute = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.ChooseOrientExpressRoute),
            playerId: Type.String(),
            metadata: Type.Optional(ChooseOrientExpressRouteMetadata),
            // Ordered from Trieste to the Approach.
            route: Type.Array(RailwayRef)
        })
    ])
)

export const ChooseOrientExpressRouteValidator = Compile(ChooseOrientExpressRoute)

export function isChooseOrientExpressRoute(
    action?: GameAction
): action is ChooseOrientExpressRoute {
    return action?.type === ActionType.ChooseOrientExpressRoute
}

// Once a game, the builder who first joins Trieste to an Approach picks a route; its railways are
// taken as they stand at the pick (rules-interpretations.md, Orient Express).
export class HydratedChooseOrientExpressRoute
    extends HydratableAction<typeof ChooseOrientExpressRoute>
    implements ChooseOrientExpressRoute
{
    declare type: ActionType.ChooseOrientExpressRoute
    declare playerId: string
    declare metadata?: ChooseOrientExpressRouteMetadata
    declare route: RailwayRef[]

    constructor(data: ChooseOrientExpressRoute) {
        super(data, ChooseOrientExpressRouteValidator)
    }

    apply(state: HydratedBalkanRailwaysGameState, _context?: MachineContext) {
        assert(state.orientExpress === undefined, 'The Orient Express is already claimed')
        const route = this.route.map((ref) => this.railwayNamed(state, ref))
        const refusal = routeRefusal(BALKAN_MAP, route)
        if (refusal) {
            throw new Error(`${this.playerId} may not pick that route: ${refusal}`)
        }
        const gains = routePayout(route).map(({ playerId, railways, amount }) => {
            const raise = state.raiseIncome(playerId, amount)
            return {
                playerId,
                railways,
                incomeGained: raise.gained,
                incomeMarkersTaken: raise.markersTaken
            }
        })
        const picker = state.getPlayerState(this.playerId)
        const loansBefore = picker.loans
        picker.loans = loansAfterForgiving(loansBefore)
        state.orientExpress = { playerId: this.playerId, route }
        this.metadata = {
            round: state.currentRoundNumber(),
            gains,
            loanForgiven: picker.loans < loansBefore
        }
    }

    private railwayNamed(state: HydratedBalkanRailwaysGameState, ref: RailwayRef): Railway {
        const railway = railwayAt(BALKAN_MAP, state.track, ref)
        assert(railway, `${ref.playerId} has no railway at ${ref.hexId}`)
        return railway
    }
}
