import type { BoardMap } from '../data/boardMap.js'
import { RAILROAD_COLOURS, type RailroadColour } from '../data/colours.js'
import type { CityId, RailroadId } from '../data/ids.js'
import type { BoardPosition } from '../model/gameState.js'
import { homeCandidates, placementTest } from './placement.js'
import { cubesLeft } from './supply.js'

// Charter a Railroad: the colours with the most cubes left, in the colours' order; with one, it is
// the railroad's colour, and with several the President chooses among them (rules-interpretations:
// Colour and its cube).
export function leadingColours(position: BoardPosition): RailroadColour[] {
    const most = Math.max(...RAILROAD_COLOURS.map((colour) => cubesLeft(position, colour)))
    return RAILROAD_COLOURS.filter((colour) => cubesLeft(position, colour) === most)
}

// Charter a Railroad: the home cities a newly chartered railroad may build from, each one where its
// home cube is a legal placement and from which a second city can then be reached within the
// treasury and the cubes left. None cancels the charter; if any, the President must build from one
// (rules-interpretations: Home city, Cancelling a charter).
export function homeOptions(
    board: BoardMap,
    position: BoardPosition,
    railroadId: RailroadId,
    treasury: number
): CityId[] {
    return homeCandidates(board, position, railroadId).filter(
        (cityId) =>
            placementTest(board, position, railroadId, board.cityHexId(cityId), {
                moneyLeft: treasury,
                charter: true
            }).legal
    )
}

// Charter a Railroad: a starting railroad, its colour set, builds at once from its printed home city
// when that city is a home it may build from; any other railroad, or a starting one that cannot
// build, goes on to the choice of its home city (rules-interpretations: Home city).
export function derivedHome(
    board: BoardMap,
    position: BoardPosition,
    railroadId: RailroadId,
    treasury: number
): CityId | undefined {
    if (!board.railroad(railroadId).starting) {
        return undefined
    }
    const [cityId] = homeOptions(board, position, railroadId, treasury)
    return cityId
}
