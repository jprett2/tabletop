import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { RAILROAD_IDS, RailroadId } from '../components/railroads.js'
import { DECISIONS, RANCH_INCOME } from '../components/rules.js'
import { ActionType } from '../definition/actions.js'
import { DividendPayout, payShareholders } from '../model/dividends.js'
import { dividendPerShare, generalDividendsDue } from '../model/economy.js'
import { DecisionMarkers, type HydratedTexasPacificGameState } from '../model/gameState.js'
import { railroadIncome, sharesSold } from '../model/network.js'

export type DividendRate = Type.Static<typeof DividendRate>
export const DividendRate = Type.Object({
    railroadId: Type.Enum(RailroadId),
    income: Type.Integer({ minimum: 0 }),
    perShare: Type.Integer({ minimum: 0 })
})

export type RanchIncome = Type.Static<typeof RanchIncome>
export const RanchIncome = Type.Object({
    playerId: Type.String(),
    ranches: Type.Integer({ minimum: 1 }),
    amount: Type.Integer({ minimum: 1 })
})

export type PayGeneralDividendsMetadata = Type.Static<typeof PayGeneralDividendsMetadata>
export const PayGeneralDividendsMetadata = Type.Object({
    // The railroads with a certificate held, each paying its rate per certificate.
    rates: Type.Array(DividendRate),
    payouts: Type.Array(DividendPayout),
    ranchIncome: Type.Array(RanchIncome),
    markersBefore: DecisionMarkers,
    // The round these General Dividends end, counted from 1.
    round: Type.Integer({ minimum: 1 })
})

export type PayGeneralDividends = Type.Static<typeof PayGeneralDividends>
export const PayGeneralDividends = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.PayGeneralDividends),
            metadata: Type.Optional(PayGeneralDividendsMetadata)
        })
    ])
)

export const PayGeneralDividendsValidator = Compile(PayGeneralDividends)

export function isPayGeneralDividends(action?: GameAction): action is PayGeneralDividends {
    return action?.type === ActionType.PayGeneralDividends
}

export class HydratedPayGeneralDividends
    extends HydratableAction<typeof PayGeneralDividends>
    implements PayGeneralDividends
{
    declare type: ActionType.PayGeneralDividends
    declare metadata?: PayGeneralDividendsMetadata

    constructor(data: PayGeneralDividends) {
        super(data, PayGeneralDividendsValidator)
    }

    // General Dividends (rulings: General Dividends): each railroad with a certificate held, one
    // gone West included, pays from the bank its income divided by its certificates sold, rounded
    // up, per certificate; then each player gets $1 per Ranch marker; then every marker goes back
    // to Start and the round ends.
    apply(state: HydratedTexasPacificGameState, _context?: MachineContext) {
        assert(generalDividendsDue(state.decisions), 'Two Decision markers must be in End')
        const rates = RAILROAD_IDS.filter(
            (railroadId) => sharesSold(state.railroad(railroadId)) > 0
        ).map((railroadId) => ({
            railroadId,
            income: railroadIncome(state, railroadId),
            perShare: dividendPerShare(state, railroadId)
        }))
        const payouts = rates.flatMap((rate) =>
            payShareholders(state, rate.railroadId, rate.perShare)
        )
        const ranchIncome = this.payRanchIncome(state)
        const markersBefore = { ...state.decisions }
        for (const decision of DECISIONS) {
            state.decisions[decision] = 0
        }
        const round = state.rounds.endRound(state.actionCount).number
        this.metadata = { rates, payouts, ranchIncome, markersBefore, round }
    }

    private payRanchIncome(state: HydratedTexasPacificGameState): RanchIncome[] {
        const ranchIncome = state.players
            .filter((player) => player.ranches > 0)
            .map((player) => ({
                playerId: player.playerId,
                ranches: player.ranches,
                amount: player.ranches * RANCH_INCOME
            }))
        for (const income of ranchIncome) {
            state.getPlayerState(income.playerId).cash += income.amount
        }
        return ranchIncome
    }
}
