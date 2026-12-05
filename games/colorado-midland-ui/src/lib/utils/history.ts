import type { GameAction } from '@tabletop/common'
import {
    coloradoBoard,
    isBuild,
    isBuildTrack,
    isChooseFirstRailroad,
    isCloseMines,
    isDeclineTakeover,
    isEndRound,
    isFinishBuild,
    isPlaceClaim,
    isPlayerCount,
    isScoreMines,
    isShutDownMine,
    isStartRailroad,
    isTakeOverGroup,
    MINE_TRACK_LENGTH,
    type DistrictId,
    type RailroadId
} from '@tabletop/colorado-midland'
import {
    bigBonusText,
    describeAction,
    pointsLeftText,
    replacementOrderText,
    type PlayerNamer
} from './describeAction.js'
import { districtName, railroadName } from './style.js'

// The History tab: setup, then each round, each a list of lines in the order play went. A line
// says what happened; a round's scoring and closing are results.

export type HistoryLine = {
    key: string
    text: string
    // A round's scoring, closing or Replacement Order, rather than a player's move.
    result: boolean
    // The actions the line tells of, oldest first.
    actionIds: string[]
}

export type HistoryRound = {
    key: string
    title: string
    lines: HistoryLine[]
    // The one line a folded round shows: its scoring, or for setup the first railroad.
    summary: string
}

const board = coloradoBoard()

// The round an action records, if it records one.
function recordedRound(action: GameAction): number | undefined {
    if (!('metadata' in action)) {
        return undefined
    }
    const metadata = action.metadata
    if (typeof metadata === 'object' && metadata !== null && 'round' in metadata) {
        return typeof metadata.round === 'number' ? metadata.round : undefined
    }
    return undefined
}

// A Build and what it set off: its cubes, takeover answer and finish.
type BuildTurn = { playerId: string; actions: GameAction[] }

function partOfBuild(action: GameAction): boolean {
    return (
        isBuildTrack(action) ||
        isFinishBuild(action) ||
        isTakeOverGroup(action) ||
        isDeclineTakeover(action)
    )
}

// "Rhys built Red ×3, Blue · reached Georgetown", then each Big Bonus and takeover answer.
function buildLines(turn: BuildTurn, name: PlayerNamer): HistoryLine[] {
    const counts = new Map<RailroadId, number>()
    const reached: DistrictId[] = []
    const lines: HistoryLine[] = []
    const builtIds: string[] = []
    let left = 0
    for (const action of turn.actions) {
        if (isBuildTrack(action)) {
            counts.set(action.railroadId, (counts.get(action.railroadId) ?? 0) + 1)
            const districtId = board.districtIn(action.hexId)
            if (districtId !== undefined && !reached.includes(districtId)) {
                reached.push(districtId)
            }
            const payees = action.metadata?.bigBonusPayees ?? []
            if (districtId !== undefined && payees.length > 0) {
                lines.push({
                    key: `${action.id}-bonus`,
                    text: bigBonusText(districtId, payees, name),
                    result: false,
                    // The Build's line tells of the cube that paid it.
                    actionIds: []
                })
            }
        } else if (isFinishBuild(action)) {
            left = action.metadata?.pointsLeft ?? 0
        } else if (isTakeOverGroup(action) || isDeclineTakeover(action)) {
            lines.push({
                key: action.id,
                text: describeAction(action, name),
                result: false,
                actionIds: [action.id]
            })
            continue
        }
        builtIds.push(action.id)
    }
    const railroads = [...counts]
        .map(([railroadId, count]) => `${railroadName(railroadId)}${count > 1 ? ` ×${count}` : ''}`)
        .join(', ')
    const parts = [
        `${name(turn.playerId)} built ${railroads || 'no track'}`,
        ...(reached.length > 0 ? [`reached ${reached.map(districtName).join(', ')}`] : []),
        ...(left > 0 ? [pointsLeftText(left)] : [])
    ]
    return [
        {
            key: builtIds[0] ?? `${turn.playerId}-build`,
            text: parts.join(' · '),
            result: false,
            actionIds: builtIds
        },
        ...lines
    ]
}

// Groups actions, oldest first, into setup and the rounds. Setup runs until the first turn of
// round 1; each later action goes under the round it records, except the end of a round, which
// opens the next with the Locomotive's new holder.
export function historyRounds(actions: readonly GameAction[], name: PlayerNamer): HistoryRound[] {
    const rounds = new Map<string, HistoryRound>()
    let inSetup = true
    let lastRound = 1
    // Setup's claims and who placed them: the Mine Track is full once every seat has placed its
    // share of the positions.
    const placers = new Set<string>()
    let placed = 0
    let build: BuildTurn | undefined
    let buildRound: HistoryRound | undefined

    function roundFor(key: string, title: string): HistoryRound {
        const found = rounds.get(key)
        if (found) return found
        const round: HistoryRound = { key, title, lines: [], summary: '' }
        rounds.set(key, round)
        return round
    }

    function closeBuild() {
        if (build && buildRound) {
            buildRound.lines.push(...buildLines(build, name))
        }
        build = undefined
        buildRound = undefined
    }

    for (const action of actions) {
        if (build && partOfBuild(action)) {
            build.actions.push(action)
            continue
        }
        closeBuild()
        if (inSetup && (isBuild(action) || isStartRailroad(action) || isShutDownMine(action))) {
            inSetup = false
        }
        const recorded = recordedRound(action) ?? lastRound
        const number = isEndRound(action) ? recorded + 1 : recorded
        lastRound = number
        const round = inSetup
            ? roundFor('setup', 'Setup')
            : roundFor(`round-${number}`, `Round ${number}`)
        if (isBuild(action)) {
            build = { playerId: action.playerId, actions: [action] }
            buildRound = round
            continue
        }
        const text = describeAction(action, name)
        if (text === '') {
            continue
        }
        const result = isCloseMines(action) || isScoreMines(action)
        round.lines.push({ key: action.id, text, result, actionIds: [action.id] })
        if (isCloseMines(action)) {
            const order = replacementOrderText(action.metadata?.replacementOrder ?? [], name)
            if (order) {
                round.lines.push({
                    key: `${action.id}-order`,
                    text: order,
                    result: true,
                    actionIds: []
                })
            }
        }
        if (result && round.summary === '' && !isCloseMines(action)) {
            round.summary = text
        }
        if (inSetup && isPlaceClaim(action)) {
            placers.add(action.playerId)
            placed += 1
        }
        if (isChooseFirstRailroad(action)) {
            round.summary = `${railroadName(action.railroadId)} first`
        }
    }
    closeBuild()
    const setup = rounds.get('setup')
    const filled = isPlayerCount(placers.size) && placed === MINE_TRACK_LENGTH[placers.size]
    if (setup && (filled || !inSetup)) {
        setup.summary = setup.summary ? `${setup.summary} · Mine Track filled` : 'Mine Track filled'
    }
    return [...rounds.values()]
}
