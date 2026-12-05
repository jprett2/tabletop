import { type HydratedAction, type MachineStateHandler, MachineContext } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { BuildTrack, HydratedBuildTrack, isBuildTrack } from '../actions/buildTrack.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { activateTurnPlayer, afterFreeBuild } from './flow.js'

export class FreeBuildStateHandler implements MachineStateHandler<
    HydratedBuildTrack,
    HydratedSpGameState
> {
    isValidAction(
        action: HydratedAction,
        _context: MachineContext<HydratedSpGameState>
    ): action is HydratedBuildTrack {
        return isBuildTrack(action)
    }

    validActionsForPlayer(
        playerId: string,
        context: MachineContext<HydratedSpGameState>
    ): ActionType[] {
        return HydratedBuildTrack.canBuildFree(context.gameState, playerId)
            ? [ActionType.BuildTrack]
            : []
    }

    // A lone free home link is built without asking.
    enter(context: MachineContext<HydratedSpGameState>) {
        const state = context.gameState
        const railroadId = state.latestInitialAuctionRailroadId()
        activateTurnPlayer(state)
        const links = state.homeLinks(railroadId)
        if (links.length === 1) {
            context.addSystemAction(BuildTrack, {
                playerId: state.turnPlayerId(),
                railroadId,
                linkId: links[0]
            })
        }
    }

    onAction(
        _action: HydratedBuildTrack,
        context: MachineContext<HydratedSpGameState>
    ): MachineState {
        return afterFreeBuild(context.gameState)
    }
}
