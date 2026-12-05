import {
    GulfMobileOhioRuntime,
    RAILROAD_COLOURS,
    cubesLeft,
    latestTurnNumber,
    type HydratedGulfMobileOhioGameState,
    type RailroadColour,
    type RailroadId
} from '@tabletop/gulf-mobile-ohio'

// A colour's row in Cubes left: the figure, and whether it is tied for a charter's colour choice
// (gold-edged, and pressable as the colour buttons are).
export type CubesLeftRow = { colour: RailroadColour; left: number; tied: boolean }

// The status block beside the map: the progress line, the seats in turn order with the seat to act
// ringed, the Common Share Sale marker (0 is Start) and the cubes left per colour.
export type StatusView = {
    progress: string
    seatIds: string[]
    actingId: string | undefined
    saleMarker: number
    cubesLeft: CubesLeftRow[]
}

export type StatusMarks = {
    actingPlayerId?: string
    tiedColours?: readonly RailroadColour[]
}

export function statusView(
    state: HydratedGulfMobileOhioGameState,
    { actingPlayerId, tiedColours = [] }: StatusMarks = {}
): StatusView {
    const over = state.result !== undefined
    return {
        progress: over
            ? `Turn ${latestTurnNumber(state)} · final`
            : GulfMobileOhioRuntime.progression.progress(state).label,
        seatIds: [...state.turnManager.turnOrder],
        actingId: over ? undefined : actingPlayerId,
        saleMarker: state.saleMarker,
        cubesLeft: RAILROAD_COLOURS.map((colour) => ({
            colour,
            left: cubesLeft(state, colour),
            tied: tiedColours.includes(colour)
        }))
    }
}

// A player's card on the Players tab: the true VP total, cash, and the Charter and Common shares
// they hold, each in the map's order.
export type PlayerCardView = {
    playerId: string
    vp: number
    cash: number
    charterIds: RailroadId[]
    commonIds: RailroadId[]
    acting: boolean
}

export function playerCards(
    state: HydratedGulfMobileOhioGameState,
    actingPlayerId?: string
): PlayerCardView[] {
    const railroadIds = state.board.railroads.map((railroad) => railroad.id)
    return state.turnManager.turnOrder.map((playerId) => {
        const player = state.getPlayerState(playerId)
        return {
            playerId,
            vp: player.vp,
            cash: player.cash,
            charterIds: railroadIds.filter(
                (railroadId) => state.shares[railroadId]?.charterHolderId === playerId
            ),
            commonIds: railroadIds.filter(
                (railroadId) => state.shares[railroadId]?.commonHolderId === playerId
            ),
            acting: state.result === undefined && playerId === actingPlayerId
        }
    })
}
