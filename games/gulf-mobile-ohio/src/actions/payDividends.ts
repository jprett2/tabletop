import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { DIVIDEND_SPACE } from '../data/dividends.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { dividendsDue } from '../rules/dividends.js'
import { ActionTurn, turnNumber } from '../rules/turns.js'

export type PayDividendsRefusal = 'marker-not-on-dividends'

export type PayDividendsVerdict = { legal: true } | { legal: false; reason: PayDividendsRefusal }

export type PayDividendsMetadata = Type.Static<typeof PayDividendsMetadata>
export const PayDividendsMetadata = Type.Object({
    turn: ActionTurn,
    // Each player's payout, by player.
    payouts: Type.Record(Type.String(), Type.Integer({ minimum: 0 }))
})

export type PayDividends = Type.Static<typeof PayDividends>
export const PayDividends = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.PayDividends),
            metadata: Type.Optional(PayDividendsMetadata)
        })
    ])
)

export const PayDividendsValidator = Compile(PayDividends)

export function isPayDividends(action?: GameAction): action is PayDividends {
    return action?.type === ActionType.PayDividends
}

// The game's own action when the Common Share Sale marker reaches its last space.
export class HydratedPayDividends
    extends HydratableAction<typeof PayDividends>
    implements PayDividends
{
    declare type: ActionType.PayDividends
    declare metadata?: PayDividendsMetadata

    constructor(data: PayDividends) {
        super(data, PayDividendsValidator)
    }

    verdict(state: HydratedGulfMobileOhioGameState): PayDividendsVerdict {
        return state.saleMarker === DIVIDEND_SPACE
            ? { legal: true }
            : { legal: false, reason: 'marker-not-on-dividends' }
    }

    // Dividends: the bank pays every player for the shares they hold, and the marker goes back to
    // Start (rules-interpretations: The Common Share Sale marker, Dividends).
    apply(state: HydratedGulfMobileOhioGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`No dividends are due: ${verdict.reason}`)
        }
        const payouts = dividendsDue(state)
        for (const [playerId, amount] of Object.entries(payouts)) {
            state.getPlayerState(playerId).cash += amount
        }
        state.saleMarker = 0
        this.metadata = { turn: turnNumber(state), payouts }
    }
}
