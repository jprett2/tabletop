import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { RailroadId } from '../maps/types.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { Payout, payShareholders } from '../model/payouts.js'
import { assertOperatingPresident, isOperatingPresident } from './operating.js'

export type PayDividendsMetadata = Type.Static<typeof PayDividendsMetadata>
export const PayDividendsMetadata = Type.Object({
    income: Type.Number(),
    payouts: Type.Array(Payout),
    round: Type.Number()
})

export type PayDividends = Type.Static<typeof PayDividends>
export const PayDividends = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.PayDividends),
            playerId: Type.String(),
            metadata: Type.Optional(PayDividendsMetadata),
            railroadId: Type.Enum(RailroadId),
            perShare: Type.Number()
        })
    ])
)

export const PayDividendsValidator = Compile(PayDividends)

export function isPayDividends(action?: GameAction): action is PayDividends {
    return action?.type === ActionType.PayDividends
}

export class HydratedPayDividends
    extends HydratableAction<typeof PayDividends>
    implements PayDividends
{
    declare type: ActionType.PayDividends
    declare playerId: string
    declare metadata?: PayDividendsMetadata
    declare railroadId: RailroadId
    declare perShare: number

    constructor(data: PayDividends) {
        super(data, PayDividendsValidator)
    }

    // The railroad's income comes from the bank into its treasury only now; then the treasury
    // pays the chosen amount on every share players hold.
    apply(state: HydratedSpGameState, _context?: MachineContext) {
        assert(state.machineState === MachineState.PayingDividends, 'Dividends are not due')
        assertOperatingPresident(state, this.playerId, this.railroadId)
        assert(
            Number.isSafeInteger(this.perShare) &&
                this.perShare >= 0 &&
                this.perShare <= state.maximumDividendPerShare(this.railroadId),
            'The dividend must be whole dollars the treasury can pay'
        )
        const income = state.income(this.railroadId)
        state.railroad(this.railroadId).treasury += income
        const payouts = payShareholders(state, this.railroadId, this.perShare)
        this.metadata = { income, payouts, round: state.roundNumber() }
    }

    static canPay(state: HydratedSpGameState, playerId: string): boolean {
        return isOperatingPresident(state, playerId)
    }
}
