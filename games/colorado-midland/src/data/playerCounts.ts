export const PLAYER_COUNTS = [3, 4, 5] as const

export type PlayerCount = (typeof PLAYER_COUNTS)[number]

export const CLAIMS_DEALT: Readonly<Record<PlayerCount, number>> = { 3: 20, 4: 15, 5: 12 }

export const CLAIMS_SET_ASIDE = 5

export const MINE_TRACK_LENGTH: Readonly<Record<PlayerCount, number>> = { 3: 9, 4: 12, 5: 15 }

export function isPlayerCount(count: number): count is PlayerCount {
    return PLAYER_COUNTS.some((playerCount) => playerCount === count)
}

export function closuresPerRound(playerCount: PlayerCount): number {
    return playerCount
}
