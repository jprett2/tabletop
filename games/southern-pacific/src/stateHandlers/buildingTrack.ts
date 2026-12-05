import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { HydratedBuildTrack, isBuildTrack } from '../actions/buildTrack.js'
import { FinishTrack, HydratedFinishTrack, isFinishTrack } from '../actions/finishTrack.js'
import { HydratedOfferPurchase, isOfferPurchase } from '../actions/offerPurchase.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { activateTurnPlayer } from './flow.js'

type BuildingAction = HydratedBuildTrack | HydratedOfferPurchase | HydratedFinishTrack

export class BuildingTrackStateHandler implements MachineStateHandler<
    BuildingAction,
    HydratedSpGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedSpGameState>
    ): action is BuildingAction {
        return isBuildTrack(action) || isOfferPurchase(action) || isFinishTrack(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedSpGameState>
    ): ActionType[] {
        const state = context.gameState
        const available: [ActionType, boolean][] = [
            [ActionType.BuildTrack, HydratedBuildTrack.canBuild(state, playerId)],
            [ActionType.OfferPurchase, HydratedOfferPurchase.canOffer(state, playerId)],
            [ActionType.FinishTrack, HydratedFinishTrack.canFinish(state, playerId)]
        ]
        return available.filter(([, allowed]) => allowed).map(([type]) => type)
    }

    // Build/Buy finishes without asking once nothing more can be built or bought.
    enter(context: MachineContext<HydratedSpGameState>) {
        const state = context.gameState
        activateTurnPlayer(state)
        const presidentId = state.turnPlayerId()
        if (
            !HydratedBuildTrack.canBuild(state, presidentId) &&
            !HydratedOfferPurchase.canOffer(state, presidentId)
        ) {
            context.addSystemAction(FinishTrack, {
                playerId: presidentId,
                railroadId: state.operatingRailroadId()
            })
        }
    }

    onAction(action: BuildingAction, context: MachineContext<HydratedSpGameState>): MachineState {
        if (isFinishTrack(action)) {
            return MachineState.PayingDividends
        }
        return context.gameState.sale === undefined
            ? MachineState.BuildingTrack
            : MachineState.SaleNegotiation
    }
}
