import type { RailroadId } from '../data/ids.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { hasLegalPlacement } from './placement.js'

// Charter a Railroad: any railroad available, its Charter share by the board (rules-interpretations:
// Actions offered). In the map's railroad order.
export function charterableRailroadIds(state: HydratedGulfMobileOhioGameState): RailroadId[] {
    return state.board.railroads
        .map((railroad) => railroad.id)
        .filter((railroadId) => state.railroads[railroadId]?.status === 'available')
}

// Auction a Common Share: a chartered railroad's Common share, once its Charter is sold and until
// the Common is (rules-interpretations: Which Common shares can be auctioned). In the map's railroad
// order.
export function auctionableCommonIds(state: HydratedGulfMobileOhioGameState): RailroadId[] {
    return state.board.railroads
        .map((railroad) => railroad.id)
        .filter((railroadId) => {
            const shares = state.shares[railroadId]
            return (
                state.railroads[railroadId]?.status === 'chartered' &&
                shares?.charterHolderId !== undefined &&
                shares.commonHolderId === undefined
            )
        })
}

// Presidential Expansion: the railroads whose Charter the player holds that can place a cube the
// player can pay for, which needs a cube of the colour left and $3 (rules-interpretations:
// Presidential Expansion). In the map's railroad order.
export function presidentialRailroadIds(
    state: HydratedGulfMobileOhioGameState,
    playerId: string
): RailroadId[] {
    const cash = state.getPlayerState(playerId).cash
    return state.board.railroads
        .map((railroad) => railroad.id)
        .filter(
            (railroadId) =>
                state.shares[railroadId]?.charterHolderId === playerId &&
                state.railroads[railroadId]?.status === 'chartered' &&
                hasLegalPlacement(state.board, state, railroadId, {
                    moneyLeft: cash,
                    charter: false
                })
        )
}
