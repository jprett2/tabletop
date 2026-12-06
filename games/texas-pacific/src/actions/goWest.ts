import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import {
    GameAction,
    HydratableAction,
    MachineContext,
    assert,
    assertExists
} from '@tabletop/common'
import { RailroadId } from '../components/railroads.js'
import { ActionType } from '../definition/actions.js'
import { DividendPayout, payShareholders } from '../model/dividends.js'
import { dividendPerShare } from '../model/economy.js'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'
import { goWestOpen } from '../model/goWest.js'
import { cubesLeft, railroadIncome } from '../model/network.js'

export type GoWestMetadata = Type.Static<typeof GoWestMetadata>
export const GoWestMetadata = Type.Object({
    railroadId: Type.Enum(RailroadId),
    income: Type.Integer({ minimum: 0 }),
    perShare: Type.Integer({ minimum: 0 }),
    payouts: Type.Array(DividendPayout),
    treasuryToBank: Type.Integer({ minimum: 0 }),
    cubesRemoved: Type.Integer({ minimum: 0 }),
    built: Type.Array(Type.String())
})

export type GoWest = Type.Static<typeof GoWest>
export const GoWest = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.GoWest),
            playerId: Type.String(),
            metadata: Type.Optional(GoWestMetadata)
        })
    ])
)

export const GoWestValidator = Compile(GoWest)

export function isGoWest(action?: GameAction): action is GoWest {
    return action?.type === ActionType.GoWest
}

export class HydratedGoWest extends HydratableAction<typeof GoWest> implements GoWest {
    declare type: ActionType.GoWest
    declare playerId: string
    declare metadata?: GoWestMetadata

    constructor(data: GoWest) {
        super(data, GoWestValidator)
    }

    // Go West (rulings: going West): the bank pays each holder the income divided by the
    // certificates sold, rounded up, per certificate; the railroad's unused cubes leave the game,
    // its treasury goes to the bank, and the Track Decision ends, any builds left lost.
    apply(state: HydratedTexasPacificGameState, _context?: MachineContext) {
        assert(state.isBuildingTrack(this.playerId), 'It is not your Track Decision')
        const decision = state.trackDecision
        assertExists(decision, 'No Track Decision is under way')
        assert(goWestOpen(state, decision), 'The railroad cannot Go West now')
        const railroadId = decision.railroadId
        const railroad = state.railroad(railroadId)
        const perShare = dividendPerShare(state, railroadId)
        const payouts = payShareholders(state, railroadId, perShare)
        const treasuryToBank = railroad.treasury
        const cubesRemoved = cubesLeft(railroad)
        railroad.treasury = 0
        railroad.wentWest = true
        state.trackDecision = undefined
        this.metadata = {
            railroadId,
            income: railroadIncome(state, railroadId),
            perShare,
            payouts,
            treasuryToBank,
            cubesRemoved,
            built: decision.built
        }
    }

    static canGoWest(state: HydratedTexasPacificGameState, playerId: string): boolean {
        const decision = state.trackDecision
        return (
            decision !== undefined && state.isBuildingTrack(playerId) && goWestOpen(state, decision)
        )
    }
}
