import { CUBES_PER_RAILROAD, MARKERS_PER_RAILROAD, RAILROAD_IDS } from '../data/railroads.js'
import type { SncfProjectedState } from '../model/gameState.js'
import { knownShares } from '../model/playerState.js'

// For specs only, on a state that shows every seat's holdings: each of a colour's 33 cubes is its marker, in its
// box, track on the map or a share held, and each seat's public share count is the sum of its
// shares. Returns one line per broken count; none when every count holds.
export function cubeAccountingErrors(state: SncfProjectedState): string[] {
    const errors: string[] = []
    for (const railroadId of RAILROAD_IDS) {
        const track = Object.values(state.track).filter((railroadIds) =>
            railroadIds.includes(railroadId)
        ).length
        const shares = state.players.reduce(
            (sum, player) => sum + (knownShares(player)[railroadId] ?? 0),
            0
        )
        const total = MARKERS_PER_RAILROAD + state.boxes[railroadId] + track + shares
        if (total !== CUBES_PER_RAILROAD) {
            errors.push(
                `${railroadId}: marker ${MARKERS_PER_RAILROAD} + box ${state.boxes[railroadId]} + track ${track} + shares ${shares} = ${total}, not ${CUBES_PER_RAILROAD}`
            )
        }
    }
    for (const player of state.players) {
        const held = Object.values(knownShares(player)).reduce(
            (sum, count) => sum + (count ?? 0),
            0
        )
        if (held !== player.shareCount) {
            errors.push(`${player.playerId}: share count ${player.shareCount}, holding ${held}`)
        }
    }
    return errors
}
