import type { DistrictId } from '../data/coloradoMap.js'
import type { MineOnTrack } from '../model/gameState.js'

// For specs: a mine the engine has just placed, less the id it minted, to match with `toMatchObject`.
export function placedMine(districtId: DistrictId, playerId: string): Omit<MineOnTrack, 'mineId'> {
    return { districtId, playerId, scored: false }
}
