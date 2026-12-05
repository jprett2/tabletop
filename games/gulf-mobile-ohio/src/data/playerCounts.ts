export const PLAYER_COUNTS = [3, 4, 5] as const

export type PlayerCount = (typeof PLAYER_COUNTS)[number]

export const STARTING_CASH: Readonly<Record<PlayerCount, number>> = { 3: 40, 4: 30, 5: 24 }

export function isPlayerCount(count: number): count is PlayerCount {
    return PLAYER_COUNTS.some((playerCount) => playerCount === count)
}
