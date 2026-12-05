import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedSncfGameState } from '../model/gameState.js'
import { knownShares } from '../model/playerState.js'
import { startIsForced } from '../rules/startRailroad.js'
import { sellableRailroads } from '../rules/stock.js'
import { isTurnStepOf, RoundNumber, TurnNumber, turnStamp } from '../rules/turn.js'

// What history shows of a sale: the turn and round, and the colour sold, which everyone sees.
export type SellShareMetadata = Type.Static<typeof SellShareMetadata>
export const SellShareMetadata = Type.Object({
    turn: TurnNumber,
    round: RoundNumber,
    railroadId: RailroadId
})

export type SellShare = Type.Static<typeof SellShare>
export const SellShare = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.SellShare),
            playerId: Type.String(),
            railroadId: RailroadId,
            metadata: Type.Optional(SellShareMetadata)
        })
    ])
)

export const SellShareValidator = Compile(SellShare)

export function isSellShare(action?: GameAction): action is SellShare {
    return action?.type === ActionType.SellShare
}

export class HydratedSellShare extends HydratableAction<typeof SellShare> implements SellShare {
    declare type: ActionType.SellShare
    declare playerId: string
    declare railroadId: RailroadId
    declare metadata?: SellShareMetadata

    constructor(data: SellShare) {
        super(data, SellShareValidator)
    }

    // Sell and Buy Stock: the seat returns one share it holds to the railroad's box, and only one
    // whose sale leaves a legal buy; never on the turn that must start a railroad (Germany).
    isLegal(state: HydratedSncfGameState): boolean {
        return (
            isTurnStepOf(state, this.playerId, MachineState.ChoosingAction) &&
            !startIsForced(state) &&
            sellableRailroads(state, this.playerId).includes(this.railroadId)
        )
    }

    // Sell and Buy Stock: the share goes back to its box, and the buy may not take that colour
    // (rules-interpretations: Not the colour just sold).
    apply(state: HydratedSncfGameState, _context?: MachineContext) {
        assert(this.isLegal(state), `No share of ${this.railroadId} can be sold now`)
        const player = state.getPlayerState(this.playerId)
        const shares = knownShares(player)
        const left = player.sharesOf(this.railroadId) - 1
        if (left > 0) {
            shares[this.railroadId] = left
        } else {
            delete shares[this.railroadId]
        }
        player.shareCount -= 1
        state.boxes[this.railroadId] += 1
        state.trade = { soldRailroadId: this.railroadId }
        this.metadata = { ...turnStamp(state), railroadId: this.railroadId }
    }

    // Sell and Buy Stock: at the turn's start, the seat holds a share whose sale leaves a buy
    // (rules-interpretations: A sale is always possible in France). Germany: not on the turn that
    // must start a railroad (rules-interpretations: When a railroad may start).
    static canSell(state: HydratedSncfGameState, playerId: string): boolean {
        return (
            isTurnStepOf(state, playerId, MachineState.ChoosingAction) &&
            !startIsForced(state) &&
            sellableRailroads(state, playerId).length > 0
        )
    }
}
