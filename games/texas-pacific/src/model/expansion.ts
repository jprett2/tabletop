import { isMapHex, neighboringHexes, type HexId } from '../components/map.js'
import { startCityRailroad, trackLimit, type RailroadId } from '../components/railroads.js'
import { BASE_TRACK_COST } from '../components/rules.js'
import { cubesLeft, findRailroad, occupants, type BoardState } from './network.js'

// Track Decision: $2 times one more than the railroads already in the hex.
export function buildCost(board: BoardState, railroadId: RailroadId, hexId: HexId): number {
    const others = occupants(board, hexId).filter((id) => id !== railroadId)
    return BASE_TRACK_COST * (others.length + 1)
}

// Track Decision: where a railroad may place its next cube (rulings: connection, barred hexes).
// Dallas is no start city, so it is never barred (rulings: Dallas is open).
export function entryRefusal(
    board: BoardState,
    railroadId: RailroadId,
    hexId: HexId
): string | undefined {
    if (!isMapHex(hexId)) {
        return 'There is no such hex'
    }
    const track = findRailroad(board, railroadId).track
    if (track.includes(hexId)) {
        return 'The railroad is already there'
    }
    if (!neighboringHexes(hexId).some((id) => track.includes(id))) {
        return 'New track must be next to the railroad’s own track'
    }
    const owner = startCityRailroad(hexId)
    if (owner !== undefined && owner !== railroadId) {
        return 'No railroad may enter another railroad’s start city'
    }
    return undefined
}

export function canEnter(board: BoardState, railroadId: RailroadId, hexId: HexId): boolean {
    return entryRefusal(board, railroadId, hexId) === undefined
}

// The hexes a railroad's track could reach next, whatever they cost.
export function frontier(board: BoardState, railroadId: RailroadId): HexId[] {
    const track = findRailroad(board, railroadId).track
    const reach = new Set(track.flatMap((hexId) => neighboringHexes(hexId)))
    return [...reach].filter((hexId) => canEnter(board, railroadId, hexId))
}

// Track Decision: up to three track (the T&P any number), paid from the treasury, while
// cubes last.
export function buildRefusal(
    board: BoardState,
    railroadId: RailroadId,
    hexId: HexId,
    builtThisDecision: number
): string | undefined {
    const railroad = findRailroad(board, railroadId)
    const limit = trackLimit(railroadId)
    if (limit !== undefined && builtThisDecision >= limit) {
        return 'A Track Decision builds at most three track'
    }
    if (cubesLeft(railroad) === 0) {
        return 'The railroad has no track left to build'
    }
    const refusal = entryRefusal(board, railroadId, hexId)
    if (refusal !== undefined) {
        return refusal
    }
    const cost = buildCost(board, railroadId, hexId)
    return cost <= railroad.treasury ? undefined : `The treasury cannot pay $${cost}`
}

export function canBuild(
    board: BoardState,
    railroadId: RailroadId,
    hexId: HexId,
    builtThisDecision: number
): boolean {
    return buildRefusal(board, railroadId, hexId, builtThisDecision) === undefined
}

export function buildChoices(
    board: BoardState,
    railroadId: RailroadId,
    builtThisDecision: number
): HexId[] {
    return frontier(board, railroadId).filter((hexId) =>
        canBuild(board, railroadId, hexId, builtThisDecision)
    )
}
