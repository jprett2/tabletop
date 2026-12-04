import { expect } from 'vitest'
import type { DistrictId } from '../data/coloradoMap.js'
import type { MineOnTrack } from '../model/gameState.js'

// For specs: a mine the engine has just placed, under whatever id it minted.
export function placedMine(districtId: DistrictId, playerId: string): MineOnTrack {
    return { mineId: expect.any(String), districtId, playerId, scored: false }
}
