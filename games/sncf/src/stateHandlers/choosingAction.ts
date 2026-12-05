import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedChooseBuild } from '../actions/chooseBuild.js'
import { HydratedSellShare } from '../actions/sellShare.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedSncfGameState } from '../model/gameState.js'
import { turnPlayerId } from '../rules/turn.js'

type ChoosingActionAction = HydratedChooseBuild | HydratedSellShare

// The Turn: the seat whose turn it is builds railroad track or sells and buys stock.
export class ChoosingActionStateHandler implements MachineStateHandler<
    ChoosingActionAction,
    HydratedSncfGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedSncfGameState>
    ): action is ChoosingActionAction {
        return (
            (action instanceof HydratedChooseBuild || action instanceof HydratedSellShare) &&
            action.isLegal(context.gameState)
        )
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedSncfGameState>
    ): ActionType[] {
        const available: [ActionType, boolean][] = [
            [ActionType.ChooseBuild, HydratedChooseBuild.canChoose(context.gameState, playerId)],
            [ActionType.SellShare, HydratedSellShare.canSell(context.gameState, playerId)]
        ]
        return available.filter(([, allowed]) => allowed).map(([type]) => type)
    }

    // The Turn: the seat whose turn it is chooses its action.
    enter(context: MachineContext<HydratedSncfGameState>) {
        const state = context.gameState
        state.activePlayerIds = [turnPlayerId(state)]
    }

    // Sell and Buy Stock: the sale and the buy are two actions (rules-interpretations: Sell, then
    // buy).
    onAction(
        action: ChoosingActionAction,
        _context: MachineContext<HydratedSncfGameState>
    ): MachineState {
        return action instanceof HydratedSellShare ? MachineState.Buying : MachineState.Building
    }
}
