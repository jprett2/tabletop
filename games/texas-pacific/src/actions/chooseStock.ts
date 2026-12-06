import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { RailroadId } from '../components/railroads.js'
import { Decision } from '../components/rules.js'
import { ActionType } from '../definition/actions.js'
import { canTakeDecision, takeDecision } from '../model/decisions.js'
import { offerRefusal } from '../model/economy.js'
import { ShareAuctionKind, type HydratedTexasPacificGameState } from '../model/gameState.js'
import { bidRefusal, minimumBid, openShareAuction } from '../model/shareAuction.js'

export type ChooseStockMetadata = Type.Static<typeof ChooseStockMetadata>
export const ChooseStockMetadata = Type.Object({
    marker: Type.Integer(),
    minimum: Type.Integer({ minimum: 0 }),
    withdrawnPlayerIds: Type.Array(Type.String())
})

export type ChooseStock = Type.Static<typeof ChooseStock>
export const ChooseStock = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.ChooseStock),
            playerId: Type.String(),
            metadata: Type.Optional(ChooseStockMetadata),
            railroadId: Type.Enum(RailroadId),
            amount: Type.Number()
        })
    ])
)

export const ChooseStockValidator = Compile(ChooseStock)

export function isChooseStock(action?: GameAction): action is ChooseStock {
    return action?.type === ActionType.ChooseStock
}

export class HydratedChooseStock
    extends HydratableAction<typeof ChooseStock>
    implements ChooseStock
{
    declare type: ActionType.ChooseStock
    declare playerId: string
    declare metadata?: ChooseStockMetadata
    declare railroadId: RailroadId
    declare amount: number

    constructor(data: ChooseStock) {
        super(data, ChooseStockValidator)
    }

    // Stock: the chooser offers one unsold certificate and must open its auction with a bid of
    // at least the minimum (rulings: Stock is a must-act Decision; which certificates Stock may
    // offer).
    apply(state: HydratedTexasPacificGameState, _context?: MachineContext) {
        assert(state.isTurnPlayer(this.playerId), 'It is not your turn')
        const offer = offerRefusal(state, this.railroadId)
        if (offer !== undefined) throw new Error(offer)
        const minimum = minimumBid(state, this.railroadId)
        const cash = state.getPlayerState(this.playerId).cash
        const bid = bidRefusal(this.amount, minimum, cash)
        if (bid !== undefined) throw new Error(bid)
        const marker = takeDecision(state, this.playerId, Decision.Stock)
        const withdrawnPlayerIds = openShareAuction(
            state,
            ShareAuctionKind.Stock,
            this.railroadId,
            this.playerId,
            this.amount
        )
        this.metadata = { marker, minimum, withdrawnPlayerIds }
    }

    static canChooseStock(state: HydratedTexasPacificGameState, playerId: string): boolean {
        return canTakeDecision(state, playerId, Decision.Stock)
    }
}
