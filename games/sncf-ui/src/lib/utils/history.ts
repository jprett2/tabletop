import type { GameAction } from '@tabletop/common'
import {
    isBuildTrack,
    isBuyShares,
    isChooseBuild,
    isEndBuild,
    isEndGame,
    isFinishBuild,
    isSellShare,
    isStartRailroad,
    type BoardMap,
    type RailroadId
} from '@tabletop/sncf'
import { railroadName } from './style.js'

// The history panel: one line a turn, grouped by round. Every line, its turn and its round come
// from each action's input and metadata (the engine records the turn and round from its turn
// manager), never from counting the actions loaded.

// A piece of a line: plain words, a railroad (drawn with its cube), or what a city gained.
export type LinePart =
    | { kind: 'text'; text: string }
    | { kind: 'railroad'; railroadId: RailroadId }
    | { kind: 'gain'; text: string }

export type HistoryLine = {
    // The turn's number, or the end's.
    key: string
    kind: 'build' | 'trade' | 'start' | 'end'
    parts: LinePart[]
    // Whether a city gained points in it (a light rule marks the line).
    gained: boolean
    // The index of the turn's last action loaded.
    lastIndex: number
}

export type HistoryRound = {
    round: number
    lines: HistoryLine[]
    built: number
    traded: number
    started: number
}

type Gain = { name: string; points: number }

// The actions of one turn as history sees them.
type Turn = {
    turn: number
    round: number
    playerId: string
    lastIndex: number
    building?: { railroadId: RailroadId; placed: number; tracks: number; gains: Gain[] }
    trade?: { sold: RailroadId; bought?: { railroadId: RailroadId; count: number } }
    start?: { railroadId: RailroadId; name: string; points: number }
}

export type NameOf = (playerId: string) => string

const text = (words: string): LinePart => ({ kind: 'text', text: words })
const railroad = (railroadId: RailroadId): LinePart => ({ kind: 'railroad', railroadId })

function gainsText(gains: readonly Gain[]): string {
    return gains.map((gain) => `${gain.name} +${gain.points}`).join(', ')
}

function turnLine(turn: Turn, nameOf: NameOf): HistoryLine {
    const who = nameOf(turn.playerId)
    const base = { key: `turn-${turn.turn}`, lastIndex: turn.lastIndex }
    if (turn.start) {
        const { railroadId, name, points } = turn.start
        const gain = points > 0 ? `${name} +${points}` : name
        return {
            ...base,
            kind: 'start',
            parts: [
                text(`${who} started `),
                railroad(railroadId),
                text(' · '),
                { kind: 'gain', text: gain }
            ],
            gained: points > 0
        }
    }
    if (turn.trade) {
        const { sold, bought } = turn.trade
        const parts = [text(`${who} sold `), railroad(sold)]
        if (bought) {
            parts.push(text(' · bought '), railroad(bought.railroadId))
            if (bought.count > 1) {
                parts.push(text(` ×${bought.count}`))
            }
        }
        return { ...base, kind: 'trade', parts, gained: false }
    }
    const building = turn.building
    if (!building) {
        throw Error(`Turn ${turn.turn} holds no build, trade or start`)
    }
    const placed = Math.max(building.placed, building.tracks)
    const parts =
        placed > 0
            ? [text(`${who} built `), railroad(building.railroadId), text(` ×${placed}`)]
            : [text(`${who} building `), railroad(building.railroadId)]
    if (building.gains.length > 0) {
        parts.push(text(' · '), { kind: 'gain', text: gainsText(building.gains) })
    }
    return { ...base, kind: 'build', parts, gained: building.gains.length > 0 }
}

// The plain words of a line, a railroad read by its name.
export function lineText(line: HistoryLine): string {
    return line.parts
        .map((part) => (part.kind === 'railroad' ? railroadName(part.railroadId) : part.text))
        .join('')
}

// What a city's name reads in history, from the hex a track or start entered.
function cityName(board: BoardMap, hexId: string): string | undefined {
    return board.hasHex(hexId) ? board.cityIn(hexId)?.name : undefined
}

// Every turn and the end in the order played, each line placed in its round.
export function historyRounds(
    actions: readonly GameAction[],
    board: BoardMap,
    nameOf: NameOf
): HistoryRound[] {
    const turns = new Map<number, Turn>()
    const ends: { round: number; line: HistoryLine }[] = []
    const turnOf = (
        metadata: { turn: number; round: number },
        playerId: string | undefined,
        index: number
    ): Turn => {
        const known = turns.get(metadata.turn)
        if (known) {
            known.lastIndex = index
            return known
        }
        const opened: Turn = {
            turn: metadata.turn,
            round: metadata.round,
            playerId: playerId ?? '',
            lastIndex: index
        }
        turns.set(metadata.turn, opened)
        return opened
    }
    for (const [position, action] of actions.entries()) {
        const index = action.index ?? position
        if (isChooseBuild(action) && action.metadata) {
            const turn = turnOf(action.metadata, action.playerId, index)
            turn.building = { railroadId: action.railroadId, placed: 0, tracks: 0, gains: [] }
        } else if (isBuildTrack(action) && action.metadata) {
            const turn = turnOf(action.metadata, action.playerId, index)
            const { railroadId, pointsGained } = action.metadata
            turn.building ??= { railroadId, placed: 0, tracks: 0, gains: [] }
            turn.building.tracks += 1
            const name = cityName(board, action.hexId)
            if (pointsGained > 0 && name !== undefined) {
                turn.building.gains.push({ name, points: pointsGained })
            }
        } else if ((isEndBuild(action) || isFinishBuild(action)) && action.metadata) {
            const turn = turnOf(action.metadata, action.playerId, index)
            const { railroadId, placed } = action.metadata
            turn.building ??= { railroadId, placed: 0, tracks: 0, gains: [] }
            turn.building.placed = placed
        } else if (isSellShare(action) && action.metadata) {
            const turn = turnOf(action.metadata, action.playerId, index)
            turn.trade = { sold: action.metadata.railroadId }
        } else if (isBuyShares(action) && action.metadata) {
            const turn = turnOf(action.metadata, action.playerId, index)
            const { soldRailroadId, railroadId, count } = action.metadata
            turn.trade = { sold: soldRailroadId, bought: { railroadId, count } }
        } else if (isStartRailroad(action) && action.metadata) {
            const turn = turnOf(action.metadata, action.playerId, index)
            const name = board.hasCity(action.cityId) ? board.city(action.cityId).name : ''
            turn.start = {
                railroadId: action.railroadId,
                name,
                points: action.metadata.pointsGained
            }
        } else if (isEndGame(action) && action.metadata) {
            const [winner] = action.metadata.winningPlayerIds
            ends.push({
                round: action.metadata.round,
                line: {
                    key: 'end',
                    kind: 'end',
                    parts: [text(`Game over: ${winner === undefined ? '' : nameOf(winner)} wins`)],
                    gained: false,
                    lastIndex: index
                }
            })
        }
    }
    const rounds = new Map<number, HistoryRound>()
    const roundOf = (round: number): HistoryRound => {
        const known = rounds.get(round)
        if (known) {
            return known
        }
        const opened = { round, lines: [], built: 0, traded: 0, started: 0 }
        rounds.set(round, opened)
        return opened
    }
    for (const turn of [...turns.values()].toSorted((a, b) => a.turn - b.turn)) {
        const line = turnLine(turn, nameOf)
        const round = roundOf(turn.round)
        round.lines.push(line)
        if (line.kind === 'build') round.built += 1
        if (line.kind === 'trade') round.traded += 1
        if (line.kind === 'start') round.started += 1
    }
    for (const end of ends) {
        roundOf(end.round).lines.push(end.line)
    }
    return [...rounds.values()].toSorted((a, b) => a.round - b.round)
}

// A collapsed round in a few words: "2 built · 2 traded".
export function roundSummary(round: HistoryRound): string {
    const counts = [
        round.started > 0 ? `${round.started} started` : undefined,
        `${round.built} built`,
        `${round.traded} traded`
    ]
    return counts.filter((count) => count !== undefined).join(' · ')
}

// The rounds shown open: the latest three.
export const OPEN_ROUNDS = 3

// What setup did, shown under every round: on France the railroads start in the suburbs.
export function setupLines(board: BoardMap): string[] {
    return board.suburbHexIds().length > 0
        ? ['Railroads placed in the suburbs', 'Opening shares drawn']
        : ['Opening shares drawn']
}

// The line for the turn the action belongs to, for the history description of a displayed state.
export function lineForAction(
    rounds: readonly HistoryRound[],
    action: GameAction | undefined
): HistoryLine | undefined {
    if (action === undefined) {
        return undefined
    }
    const lines = rounds.flatMap((round) => round.lines)
    const index = action.index
    return lines.find((line) => index !== undefined && line.lastIndex >= index) ?? lines.at(-1)
}
