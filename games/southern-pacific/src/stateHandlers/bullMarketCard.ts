import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import type { ActionType } from '../definition/actions.js'
import type { MachineState } from '../definition/states.js'
import {
    AwardBullMarketCard,
    type HydratedAwardBullMarketCard,
    isAwardBullMarketCard
} from '../actions/awardBullMarketCard.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { afterBullMarketTurn } from './flow.js'

export class BullMarketCardStateHandler implements MachineStateHandler<
    HydratedAwardBullMarketCard,
    HydratedSpGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedSpGameState>
    ): action is HydratedAwardBullMarketCard {
        return isAwardBullMarketCard(action)
    }

    validActionsForPlayer(
        _playerId: string,
        _context: MachineContext<HydratedSpGameState>
    ): ActionType[] {
        return []
    }

    enter(context: MachineContext<HydratedSpGameState>) {
        context.gameState.activePlayerIds = []
        context.addSystemAction(AwardBullMarketCard, {})
    }

    onAction(
        _action: HydratedAwardBullMarketCard,
        context: MachineContext<HydratedSpGameState>
    ): MachineState {
        return afterBullMarketTurn(context.gameState)
    }
}
