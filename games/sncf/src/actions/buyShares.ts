import {
    GameAction,
    HydratableAction,
    MachineContext,
    assert,
    assertExists
} from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedSncfGameState } from '../model/gameState.js'
import { knownShares } from '../model/playerState.js'
import { buyableRailroads, mayBuy, type PurchaseCount } from '../rules/stock.js'
import { isTurnStepOf, RoundNumber, TurnNumber, turnStamp } from '../rules/turn.js'

const PurchaseCountSchema = Type.Union([Type.Literal(1), Type.Literal(2)])

// What history shows of a purchase, all of which everyone sees: the turn and round, the colour
// sold before it, and the colour and count bought.
export type BuySharesMetadata = Type.Static<typeof BuySharesMetadata>
export const BuySharesMetadata = Type.Object({
    turn: TurnNumber,
    round: RoundNumber,
    soldRailroadId: RailroadId,
    railroadId: RailroadId,
    count: PurchaseCountSchema
})

export type BuyShares = Type.Static<typeof BuyShares>
export const BuyShares = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.BuyShares),
            playerId: Type.String(),
            railroadId: RailroadId,
            count: PurchaseCountSchema,
            metadata: Type.Optional(BuySharesMetadata)
        })
    ])
)

export const BuySharesValidator = Compile(BuyShares)

export function isBuyShares(action?: GameAction): action is BuyShares {
    return action?.type === ActionType.BuyShares
}

export class HydratedBuyShares extends HydratableAction<typeof BuyShares> implements BuyShares {
    declare type: ActionType.BuyShares
    declare playerId: string
    declare railroadId: RailroadId
    declare count: PurchaseCount
    declare metadata?: BuySharesMetadata

    constructor(data: BuyShares) {
        super(data, BuySharesValidator)
    }

    // Sell and Buy Stock: after the sale, one or two shares of a single railroad from its box.
    isLegal(state: HydratedSncfGameState): boolean {
        return (
            isTurnStepOf(state, this.playerId, MachineState.Buying) &&
            mayBuy(state, this.railroadId, this.count)
        )
    }

    // Sell and Buy Stock: the shares leave the box for the seat, which may go past the stock
    // limit (rules-interpretations: Buying past the limit).
    apply(state: HydratedSncfGameState, _context?: MachineContext) {
        assert(this.isLegal(state), `${this.count} of ${this.railroadId} cannot be bought now`)
        assertExists(state.trade, 'A buy follows a sale')
        const { soldRailroadId } = state.trade
        const player = state.getPlayerState(this.playerId)
        knownShares(player)[this.railroadId] = player.sharesOf(this.railroadId) + this.count
        player.shareCount += this.count
        state.boxes[this.railroadId] -= this.count
        state.trade = undefined
        this.metadata = {
            ...turnStamp(state),
            soldRailroadId,
            railroadId: this.railroadId,
            count: this.count
        }
    }

    // Sell and Buy Stock: after the sale, some railroad other than the one sold has a share to buy.
    static canBuy(state: HydratedSncfGameState, playerId: string): boolean {
        return (
            isTurnStepOf(state, playerId, MachineState.Buying) && buyableRailroads(state).length > 0
        )
    }
}
