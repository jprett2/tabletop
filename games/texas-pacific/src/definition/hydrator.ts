import type { GameAction, GameHydrator, HydratedAction } from '@tabletop/common'
import { HydratedAwardShare, isAwardShare } from '../actions/awardShare.js'
import { HydratedPassBid, isPassBid } from '../actions/passBid.js'
import { HydratedPlaceBid, isPlaceBid } from '../actions/placeBid.js'
import { HydratedTexasPacificGameState, type TexasPacificGameState } from '../model/gameState.js'

export class TexasPacificHydrator implements GameHydrator<
    TexasPacificGameState,
    HydratedTexasPacificGameState
> {
    hydrateAction(data: GameAction): HydratedAction {
        switch (true) {
            case isPlaceBid(data):
                return new HydratedPlaceBid(data)
            case isPassBid(data):
                return new HydratedPassBid(data)
            case isAwardShare(data):
                return new HydratedAwardShare(data)
            default:
                throw new Error(`Unknown action type ${data.type}`)
        }
    }

    hydrateState(state: TexasPacificGameState): HydratedTexasPacificGameState {
        return new HydratedTexasPacificGameState(state)
    }
}
