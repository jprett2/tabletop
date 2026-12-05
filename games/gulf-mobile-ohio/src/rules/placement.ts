import type { BoardMap } from '../data/boardMap.js'
import { CUBE_COST } from '../data/building.js'
import type { HexId } from '../data/hexes.js'
import type { CityId, RailroadId } from '../data/ids.js'
import type { BoardPosition } from '../model/gameState.js'
import { cubesLeft } from './supply.js'
import { citiesReached, colourOf, hasTrackIn, hexesOf, railroadsIn, trackWith } from './track.js'

// What a build may still spend: the treasury, or the President's cash in a presidential build; and
// whether it is a charter build, which must reach a second city.
export type BuildLimits = {
    moneyLeft: number
    charter: boolean
}

// The placement clauses in order; the first that fails is the reason.
export type PlacementRefusal =
    | 'mountain'
    | 'railroad-in-hex'
    | 'rural-hex-taken'
    | 'colour-in-or-next-to-hex'
    | 'not-connected'
    | 'colour-out-of-cubes'
    | 'money-short'
    | 'strands-second-city'

export type PlacementVerdict = { legal: true } | { legal: false; reason: PlacementRefusal }

// Building: one cube of a chartered railroad in one hex, judged on the board as it stands.
export function placementTest(
    board: BoardMap,
    position: BoardPosition,
    railroadId: RailroadId,
    hexId: HexId,
    limits: BuildLimits
): PlacementVerdict {
    const refusal =
        hexRefusal(board, position, railroadId, hexId) ??
        connectionRefusal(board, position, railroadId, hexId) ??
        spendingRefusal(position, railroadId, limits) ??
        secondCityRefusal(board, position, railroadId, hexId, limits)
    return refusal ? { legal: false, reason: refusal } : { legal: true }
}

// Every hex the railroad may build in, in the board's reading order.
export function legalPlacements(
    board: BoardMap,
    position: BoardPosition,
    railroadId: RailroadId,
    limits: BuildLimits
): HexId[] {
    return board.hexes
        .map((hex) => hex.id)
        .filter((hexId) => placementTest(board, position, railroadId, hexId, limits).legal)
}

export function hasLegalPlacement(
    board: BoardMap,
    position: BoardPosition,
    railroadId: RailroadId,
    limits: BuildLimits
): boolean {
    return board.hexes.some(
        (hex) => placementTest(board, position, railroadId, hex.id, limits).legal
    )
}

// Where a railroad's first cube may go: a starting railroad's one home city, and either start city
// of a map's random extra starter, which starts as the starting set does; any other railroad's
// start cities that already hold a cube (rules-interpretations: Home city).
export function homeCandidates(
    board: BoardMap,
    position: BoardPosition,
    railroadId: RailroadId
): CityId[] {
    const railroad = board.railroad(railroadId)
    if (railroad.starting || position.extraStarterId === railroadId) {
        return [...railroad.startCityIds]
    }
    return railroad.startCityIds.filter(
        (cityId) => railroadsIn(position.track, board.cityHexId(cityId)).length > 0
    )
}

// The fewest cubes that connect the railroad to a city it does not hold yet, each a placement the
// board allows as it stands, or undefined when no city can be reached (rules-interpretations:
// Building towards the second city). The money and cubes to pay for them are the caller's to judge.
export function cubesToSecondCity(
    board: BoardMap,
    position: BoardPosition,
    railroadId: RailroadId
): number | undefined {
    const reached = new Set<HexId>(hexesOf(position.track, railroadId))
    let frontier = [...reached]
    for (let cubes = 1; frontier.length > 0; cubes++) {
        const next: HexId[] = []
        for (const hexId of frontier) {
            for (const adjacent of board.adjacentHexIds(hexId)) {
                if (reached.has(adjacent) || hexRefusal(board, position, railroadId, adjacent)) {
                    continue
                }
                if (board.cityIn(adjacent) !== undefined) {
                    return cubes
                }
                reached.add(adjacent)
                next.push(adjacent)
            }
        }
        frontier = next
    }
    return undefined
}

// Clauses 1 to 4, which the hex and its neighbours decide: not a mountain; no cube of the railroad
// there yet; a rural hex still empty; and no other railroad's cube of the same colour in it or next
// to it (rules-interpretations: One cube per railroad per hex, Same-colour exclusion).
function hexRefusal(
    board: BoardMap,
    position: BoardPosition,
    railroadId: RailroadId,
    hexId: HexId
): PlacementRefusal | undefined {
    const kind = board.kind(hexId)
    if (kind === 'mountain') {
        return 'mountain'
    }
    if (hasTrackIn(position.track, hexId, railroadId)) {
        return 'railroad-in-hex'
    }
    if (kind === 'rural' && railroadsIn(position.track, hexId).length > 0) {
        return 'rural-hex-taken'
    }
    if (sameColourInOrNextTo(board, position, railroadId, hexId)) {
        return 'colour-in-or-next-to-hex'
    }
    return undefined
}

function sameColourInOrNextTo(
    board: BoardMap,
    { track, railroads }: BoardPosition,
    railroadId: RailroadId,
    hexId: HexId
): boolean {
    const colour = colourOf(railroads, railroadId)
    return [hexId, ...board.adjacentHexIds(hexId)].some((nearby) =>
        railroadsIn(track, nearby).some(
            (other) => other !== railroadId && colourOf(railroads, other) === colour
        )
    )
}

// Clause 5: next to a cube of the railroad itself, never through another railroad's cube; the first
// cube goes in a home city, the one the President chose once chosen (rules-interpretations:
// Connection by own track, Home city).
function connectionRefusal(
    board: BoardMap,
    position: BoardPosition,
    railroadId: RailroadId,
    hexId: HexId
): PlacementRefusal | undefined {
    const { track, railroads } = position
    if (hexesOf(track, railroadId).length > 0) {
        const connected = board
            .adjacentHexIds(hexId)
            .some((adjacent) => hasTrackIn(track, adjacent, railroadId))
        return connected ? undefined : 'not-connected'
    }
    const cityId = board.cityIn(hexId)
    const railroad = railroads[railroadId]
    const chosenHome = railroad?.status === 'chartered' ? railroad.homeCityId : undefined
    const isHome =
        cityId !== undefined &&
        homeCandidates(board, position, railroadId).includes(cityId) &&
        (chosenHome === undefined || chosenHome === cityId)
    return isHome ? undefined : 'not-connected'
}

// Clauses 6 and 7: a cube of the colour left, and $3 to pay for it (rules-interpretations: Supply
// counts the Charter cube).
function spendingRefusal(
    position: BoardPosition,
    railroadId: RailroadId,
    limits: BuildLimits
): PlacementRefusal | undefined {
    if (cubesLeft(position, colourOf(position.railroads, railroadId)) < 1) {
        return 'colour-out-of-cubes'
    }
    if (limits.moneyLeft < CUBE_COST) {
        return 'money-short'
    }
    return undefined
}

// Clause 8: a charter build that has not reached its second city keeps a way to one within the money
// and cubes left after this cube (rules-interpretations: Building towards the second city).
function secondCityRefusal(
    board: BoardMap,
    position: BoardPosition,
    railroadId: RailroadId,
    hexId: HexId,
    limits: BuildLimits
): PlacementRefusal | undefined {
    if (!limits.charter || citiesReached(board, position.track, railroadId).length >= 2) {
        return undefined
    }
    const after = { ...position, track: trackWith(position.track, { hexId, railroadId }) }
    if (citiesReached(board, after.track, railroadId).length >= 2) {
        return undefined
    }
    const needed = cubesToSecondCity(board, after, railroadId)
    const affordable = Math.min(
        Math.floor((limits.moneyLeft - CUBE_COST) / CUBE_COST),
        cubesLeft(after, colourOf(after.railroads, railroadId))
    )
    return needed !== undefined && needed <= affordable ? undefined : 'strands-second-city'
}
