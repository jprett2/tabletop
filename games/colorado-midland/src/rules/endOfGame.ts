import type { BoardMap } from '../data/boardMap.js'
import { totalClaims } from '../data/claims.js'
import { DISTRICT_IDS, type DistrictId } from '../data/coloradoMap.js'
import { END_VP_THRESHOLD } from '../data/endConditions.js'
import {
    END_TRIGGERS,
    RECORDED_END_TRIGGERS,
    type ColoradoMidlandGameState,
    type EndTrigger,
    type RecordedEndTrigger,
    type Track
} from '../model/gameState.js'
import { railroadsIn } from './track.js'

// What the end check reads at the end of a round.
export type EndCheckPosition = Pick<ColoradoMidlandGameState, 'players' | 'track' | 'endTriggers'>

// The mine districts whose hex on the board holds at least one railroad, in board order.
export function districtsReached(board: BoardMap, track: Track): DistrictId[] {
    return board.hexes.flatMap((hex) =>
        hex.terrain === 'district' && railroadsIn(track, hex.id).length > 0 ? [hex.districtId] : []
    )
}

// Every mine district hex holds at least one railroad.
export function everyDistrictReached(board: BoardMap, track: Track): boolean {
    const reached = districtsReached(board, track)
    return DISTRICT_IDS.every((districtId) => reached.includes(districtId))
}

// Check for End of Game, at the end of a round only (rules-interpretations: End check): a player at
// 60 or more victory points (rules-interpretations: Sixty VP), a player with empty Holdings
// (rules-interpretations: Empty Holdings), a Build this round that could not spend all its points,
// recorded when the Build ended (rules-interpretations: Points left unspent), or every district
// reached (rules-interpretations: Every district reached).
export function endTriggersAtRoundEnd(board: BoardMap, position: EndCheckPosition): EndTrigger[] {
    const met: Record<EndTrigger, boolean> = {
        'sixty-vp': position.players.some((player) => player.vp >= END_VP_THRESHOLD),
        'empty-holdings': position.players.some((player) => totalClaims(player.holdings) === 0),
        'could-not-spend': position.endTriggers.includes('could-not-spend'),
        'every-district-reached': everyDistrictReached(board, position.track)
    }
    return END_TRIGGERS.filter((trigger) => met[trigger])
}

// A condition met during the round is recorded once, for the end check at the round's end.
export function withEndTriggers(
    recorded: readonly RecordedEndTrigger[],
    met: readonly EndTrigger[]
): RecordedEndTrigger[] {
    return RECORDED_END_TRIGGERS.filter(
        (trigger) => recorded.includes(trigger) || met.includes(trigger)
    )
}

// End of game: most victory points wins; tied players share the win, with no tiebreak
// (rules-interpretations: Ties). Listed in seat order.
export function winningPlayerIds(
    players: readonly Pick<ColoradoMidlandGameState['players'][number], 'playerId' | 'vp'>[]
): string[] {
    const most = Math.max(...players.map((player) => player.vp))
    return players.filter((player) => player.vp === most).map((player) => player.playerId)
}
