import { isCallGameAction, type GameAction } from '@tabletop/common'
import {
    claimName,
    coloradoBoard,
    isBuild,
    isBuildTrack,
    isChooseFirstRailroad,
    isCloseMines,
    isDeclineTakeover,
    isEndGame,
    isEndRound,
    isFinishBuild,
    isPlaceClaim,
    isScoreMines,
    isShutDownMine,
    isStartRailroad,
    isTakeOverGroup,
    type ClosedMine,
    type DistrictId,
    type HexId,
    type MineScore,
    type ReplacementBox
} from '@tabletop/colorado-midland'
import { cityName, districtName, railroadName } from './style.js'

// Each action as one short line of what happened: who did what, with the figures it came to,
// never why the game allowed it or how a figure was reached.

export type PlayerNamer = (playerId: string) => string

const board = coloradoBoard()

// A claim by its district and its card's name: "Silverton (Gone West)".
export function claimLabel(districtId: DistrictId, claimNumber: number): string {
    return `${districtName(districtId)} (${claimName(districtId, claimNumber)})`
}

function cityAt(hexId: HexId): string {
    const cityId = board.cityIn(hexId)
    return cityId === undefined ? '' : cityName(cityId)
}

export function pointsLeftText(points: number): string {
    return `${points} ${points === 1 ? 'point' : 'points'} left`
}

// The players a Big Bonus paid, each with what it paid them: "Tovah +1, Dana +1".
export function bigBonusText(districtId: DistrictId, payees: readonly string[], name: PlayerNamer) {
    return `Big Bonus, ${districtName(districtId)}: ${payees.map((playerId) => `${name(playerId)} +1`).join(', ')}`
}

// What each player's mines scored this round in all, in Mine Track order of their first mine.
export function scoredText(scores: readonly MineScore[], name: PlayerNamer): string {
    const totals = new Map<string, number>()
    for (const score of scores) {
        totals.set(score.playerId, (totals.get(score.playerId) ?? 0) + score.vp)
    }
    const scored = [...totals].filter(([, vp]) => vp > 0)
    return scored.length === 0
        ? 'Mines scored: none'
        : `Mines scored: ${scored.map(([playerId, vp]) => `${name(playerId)} +${vp}`).join(', ')}`
}

export function closedText(closed: readonly ClosedMine[], name: PlayerNamer): string {
    return closed.length === 0
        ? 'Closed: none'
        : `Closed: ${closed
              .map(
                  (mine) =>
                      `${districtName(mine.districtId)} (${claimName(mine.districtId, mine.claimNumber)}, ${name(mine.playerId)})`
              )
              .join(', ')}`
}

export function replacementOrderText(
    boxes: readonly ReplacementBox[],
    name: PlayerNamer
): string | undefined {
    return boxes.length === 0
        ? undefined
        : `Replacement order: ${boxes.map((box) => name(box.playerId)).join(', ')}`
}

// "Rhys and Imre share the win", or "Rhys wins".
export function winnerText(winners: readonly string[]): string {
    if (winners.length < 2) {
        return `${winners.join('')} wins`
    }
    return `${winners.slice(0, -1).join(', ')} and ${winners.at(-1)} share the win`
}

export function describeAction(action: GameAction, name: PlayerNamer): string {
    const player = action.playerId === undefined ? '' : name(action.playerId)
    if (isCallGameAction(action)) {
        return 'Game called'
    }
    if (isChooseFirstRailroad(action)) {
        const city = action.metadata ? cityAt(action.metadata.hexId) : ''
        return `${player} started ${railroadName(action.railroadId)}${city ? ` in ${city}` : ''}`
    }
    if (isPlaceClaim(action)) {
        const metadata = action.metadata
        return metadata
            ? `${player} placed ${claimLabel(action.districtId, metadata.claimNumber)} at ${metadata.position + 1}`
            : `${player} placed ${districtName(action.districtId)}`
    }
    if (isBuild(action)) {
        return `${player} chose to build track`
    }
    if (isBuildTrack(action)) {
        const districtId = board.districtIn(action.hexId)
        const reached = districtId === undefined ? '' : ` · reached ${districtName(districtId)}`
        const payees = action.metadata?.bigBonusPayees ?? []
        const bonus =
            districtId === undefined || payees.length === 0
                ? ''
                : ` · ${bigBonusText(districtId, payees, name)}`
        return `${player} built ${railroadName(action.railroadId)}${reached}${bonus}`
    }
    if (isFinishBuild(action)) {
        const left = action.metadata?.pointsLeft ?? 0
        return left > 0
            ? `${player} finished building · ${pointsLeftText(left)}`
            : `${player} finished building`
    }
    if (isTakeOverGroup(action)) {
        const railroad = action.metadata ? railroadName(action.metadata.railroadId) : player
        return `${railroad} took over ${railroadName(action.groupId)}`
    }
    if (isDeclineTakeover(action)) {
        return action.metadata
            ? `${railroadName(action.metadata.railroadId)}: no takeover`
            : `${player}: no takeover`
    }
    if (isStartRailroad(action)) {
        const city = action.metadata ? cityAt(action.metadata.hexId) : ''
        return `${player} started ${railroadName(action.groupId)}${city ? ` in ${city}` : ''}`
    }
    if (isShutDownMine(action)) {
        const metadata = action.metadata
        if (!metadata) {
            return `${player} shut down a mine`
        }
        const shut = `${player} shut down ${claimLabel(metadata.districtId, metadata.claimNumber)} at ${metadata.position + 1}`
        const placedId = action.replacementDistrictId
        return placedId !== undefined &&
            metadata.replacementPosition !== undefined &&
            metadata.replacementClaimNumber !== undefined
            ? `${shut} · placed ${claimLabel(placedId, metadata.replacementClaimNumber)} at ${metadata.replacementPosition + 1}`
            : shut
    }
    if (isScoreMines(action)) {
        return scoredText(action.metadata?.scores ?? [], name)
    }
    if (isCloseMines(action)) {
        return closedText(action.metadata?.closed ?? [], name)
    }
    if (isEndRound(action)) {
        return action.metadata
            ? `${name(action.metadata.firstPlayerId)} takes the Locomotive`
            : 'Round over'
    }
    if (isEndGame(action)) {
        const metadata = action.metadata
        return metadata
            ? `Game over after round ${metadata.round} · ${winnerText(metadata.winningPlayerIds.map(name))}`
            : 'Game over'
    }
    return ''
}
