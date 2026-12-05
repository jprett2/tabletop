import type { BoardMap } from '../data/boardMap.js'
import { CHARTER_BONUS_VP, COLOUR_VP, PLUS_ONE_BONUS_VP } from '../data/building.js'
import { RAILROAD_COLOURS, type RailroadColour } from '../data/colours.js'
import type { HexId } from '../data/hexes.js'
import type { RailroadId } from '../data/ids.js'
import type { BoardPosition } from '../model/gameState.js'
import { citiesReached, colourOf, hexesOf, railroadsIn, trackWith } from './track.js'

// What one cube scores its placer, part by part, for the action's record: the city it stands in;
// each colour the railroad is newly connected to, one point each; and the charter bonus when a
// newly chartered railroad reaches its second city.
export type CubeVp = {
    city: number
    colours: RailroadColour[]
    charterBonus: number
}

// Building: the victory points of a cube of the railroad placed in the hex, read from the board
// before and after it.
export function cubeVp(
    board: BoardMap,
    before: BoardPosition,
    railroadId: RailroadId,
    hexId: HexId,
    build: { charter: boolean }
): CubeVp {
    const after = { ...before, track: trackWith(before.track, { hexId, railroadId }) }
    const cityId = board.cityIn(hexId)
    const connectedBefore = connectedColours(before, railroadId)
    return {
        city: cityId === undefined ? 0 : board.cityVp(cityId),
        colours: connectedColours(after, railroadId).filter(
            (colour) => !connectedBefore.includes(colour)
        ),
        charterBonus:
            build.charter && reachesSecondCity(board, before, after, railroadId)
                ? charterBonus(board, railroadId)
                : 0
    }
}

export function cubeVpTotal(vp: CubeVp): number {
    return vp.city + vp.colours.length * COLOUR_VP + vp.charterBonus
}

// The colours a railroad is connected to: the other colours present in any hex it occupies, never
// its own; derived from the board, never stored (rules-interpretations: Colour victory points).
export function connectedColours(
    position: BoardPosition,
    railroadId: RailroadId
): RailroadColour[] {
    const ownColour = colourOf(position.railroads, railroadId)
    const present = new Set(
        hexesOf(position.track, railroadId).flatMap((hexId) =>
            railroadsIn(position.track, hexId).map((other) => colourOf(position.railroads, other))
        )
    )
    return RAILROAD_COLOURS.filter((colour) => colour !== ownColour && present.has(colour))
}

function reachesSecondCity(
    board: BoardMap,
    before: BoardPosition,
    after: BoardPosition,
    railroadId: RailroadId
): boolean {
    return (
        citiesReached(board, before.track, railroadId).length === 1 &&
        citiesReached(board, after.track, railroadId).length === 2
    )
}

// The charter bonus, a point more for a "+1" railroad (rules-interpretations: Charter bonus).
function charterBonus(board: BoardMap, railroadId: RailroadId): number {
    return CHARTER_BONUS_VP + (board.railroad(railroadId).plusOne ? PLUS_ONE_BONUS_VP : 0)
}
