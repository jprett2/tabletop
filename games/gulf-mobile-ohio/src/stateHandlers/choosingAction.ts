import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { HydratedAuctionCommon } from '../actions/auctionCommon.js'
import { HydratedCharterRailroad } from '../actions/charterRailroad.js'
import { HydratedPass } from '../actions/pass.js'
import { HydratedPresidentialExpansion } from '../actions/presidentialExpansion.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import {
    auctionableCommonIds,
    charterableRailroadIds,
    presidentialRailroadIds
} from '../rules/actionsOffered.js'
import { turnPlayerId } from '../rules/turns.js'
import { endActionTurn } from './flow.js'

type ChoosingActionAction =
    HydratedCharterRailroad | HydratedAuctionCommon | HydratedPresidentialExpansion | HydratedPass

// A turn: the turn player takes one action, each offered only when it can be taken, Pass always;
// but the game's first action on a map that forces one is that charter alone
// (rules-interpretations: Actions offered, The forced first charter).
export class ChoosingActionStateHandler implements MachineStateHandler<
    ChoosingActionAction,
    HydratedGulfMobileOhioGameState
> {
    isValidAction(
        action: HydratedAction,
        context: MachineContext<HydratedGulfMobileOhioGameState>
    ): action is ChoosingActionAction {
        if (
            action instanceof HydratedCharterRailroad ||
            action instanceof HydratedAuctionCommon ||
            action instanceof HydratedPresidentialExpansion ||
            action instanceof HydratedPass
        ) {
            return action.verdict(context.gameState).legal
        }
        return false
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedGulfMobileOhioGameState>
    ): ActionType[] {
        const state = context.gameState
        if (turnPlayerId(state) !== playerId) {
            return []
        }
        const free = !state.firstCharterForced
        const offered: [ActionType, boolean][] = [
            [ActionType.CharterRailroad, charterableRailroadIds(state).length > 0],
            [ActionType.AuctionCommon, free && auctionableCommonIds(state).length > 0],
            [
                ActionType.PresidentialExpansion,
                free && presidentialRailroadIds(state, playerId).length > 0
            ],
            [ActionType.Pass, free]
        ]
        return offered.filter(([, allowed]) => allowed).map(([type]) => type)
    }

    enter(context: MachineContext<HydratedGulfMobileOhioGameState>) {
        const state = context.gameState
        state.activePlayerIds = [turnPlayerId(state)]
    }

    onAction(
        action: ChoosingActionAction,
        context: MachineContext<HydratedGulfMobileOhioGameState>
    ): MachineState {
        if (action instanceof HydratedPass) {
            return endActionTurn(context.gameState, { passed: true })
        }
        if (action instanceof HydratedPresidentialExpansion) {
            return MachineState.Building
        }
        return MachineState.Bidding
    }
}
