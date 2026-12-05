import type { GameAction } from '@tabletop/common'
import {
    ActionType,
    cubeVpTotal,
    isAwardShare,
    isCancelCharter,
    isChooseColour,
    isEndGame,
    isFinishBuild,
    isPass,
    isPayDividends,
    isPlaceCube,
    type BoardMap,
    type EndCause,
    type PlaceCube,
    type RailroadId
} from '@tabletop/gulf-mobile-ohio'
import { COLOUR_STYLE } from './style.js'

// The History tab, after Colorado Midland's: each turn under its number and the player who chose
// its action, its lines in the order play went, built only from the actions' inputs and metadata.
// A line says what happened; dividends and the end read as results.

export type HistoryLine = {
    key: string
    text: string
    // Dividends paid or the game's end, rather than a player's move.
    result: boolean
}

export type HistoryTurn = {
    key: string
    turn: number
    title: string
    lines: HistoryLine[]
    // The one line a folded turn shows: its build, else its last line.
    summary: string
}

export type PlayerNamer = (playerId: string) => string

// The actions a turn's player chooses it with; the turn is headed by their name.
const TURN_ACTIONS: readonly string[] = [
    ActionType.CharterRailroad,
    ActionType.AuctionCommon,
    ActionType.PresidentialExpansion,
    ActionType.Pass
]

// The actions told by a line of their own or as part of one; bids, drop-outs, the action chosen
// and a home city chosen (named by the build's first city) are not.
export const TOLD_ACTIONS: readonly string[] = [
    ActionType.AwardShare,
    ActionType.ChooseColour,
    ActionType.CancelCharter,
    ActionType.PlaceCube,
    ActionType.FinishBuild,
    ActionType.PayDividends,
    ActionType.Pass,
    ActionType.EndGame
]

const END_LINES: Readonly<Record<EndCause, string>> = {
    'six-colours': 'Six colours on the map · game over',
    'all-passed': 'Everyone passed · game over'
}

// The turn an action records, if it records one (every action of the game does).
export function recordedTurn(action: GameAction): number | undefined {
    if (!('metadata' in action)) {
        return undefined
    }
    const metadata = action.metadata
    if (typeof metadata === 'object' && metadata !== null && 'turn' in metadata) {
        return typeof metadata.turn === 'number' ? metadata.turn : undefined
    }
    return undefined
}

// "Dana built SC ×3 · Charleston +1, Florence +2, 1 rural · 3 VP", "(President)" after the count
// for a presidential build, or "Dana built nothing".
export function buildText(
    board: BoardMap,
    builder: string,
    railroadId: RailroadId,
    presidential: boolean,
    cubes: readonly PlaceCube[]
): string {
    if (cubes.length === 0) {
        return `${builder} built nothing`
    }
    const parts: string[] = []
    let rural = 0
    let vp = 0
    for (const cube of cubes) {
        const cubeVp = cube.metadata ? cubeVpTotal(cube.metadata.vp) : 0
        vp += cubeVp
        const cityId = board.cityIn(cube.hexId)
        if (cityId === undefined) {
            rural += 1
        } else {
            parts.push(`${board.city(cityId).name} +${cubeVp}`)
        }
    }
    if (rural > 0) {
        parts.push(`${rural} rural`)
    }
    const president = presidential ? ' (President)' : ''
    const abbreviation = board.railroad(railroadId).abbreviation
    return `${builder} built ${abbreviation} ×${cubes.length}${president} · ${parts.join(', ')} · ${vp} VP`
}

function turnLines(
    actions: readonly GameAction[],
    board: BoardMap,
    name: PlayerNamer
): HistoryLine[] {
    const lines: HistoryLine[] = []
    let cubes: PlaceCube[] = []
    let charteredId: RailroadId | undefined
    const abbreviation = (railroadId: RailroadId) => board.railroad(railroadId).abbreviation
    const line = (action: GameAction, text: string, result = false) =>
        lines.push({ key: action.id, text, result })

    for (const action of actions) {
        if (isAwardShare(action) && action.metadata) {
            const { railroadId, share, price } = action.metadata
            charteredId = share === 'charter' ? railroadId : charteredId
            const kind = share === 'charter' ? 'Charter' : 'Common'
            line(
                action,
                `${name(action.playerId)} won the ${abbreviation(railroadId)} ${kind} for $${price}`
            )
        } else if (isChooseColour(action) && charteredId !== undefined) {
            line(action, `${abbreviation(charteredId)} is ${COLOUR_STYLE[action.colour].name}`)
        } else if (isCancelCharter(action) && action.metadata) {
            line(action, `${abbreviation(action.metadata.railroadId)} charter cancelled`)
        } else if (isPlaceCube(action)) {
            cubes.push(action)
        } else if (isFinishBuild(action) && action.metadata) {
            const { railroadId, kind } = action.metadata
            const builder = name(action.playerId)
            line(action, buildText(board, builder, railroadId, kind === 'presidential', cubes))
            const madeAvailable = cubes.flatMap((cube) => cube.metadata?.madeAvailable ?? [])
            if (madeAvailable.length > 0) {
                lines.push({
                    key: `${action.id}-available`,
                    text: `Available: ${madeAvailable.map((id) => board.railroad(id).name).join(', ')}`,
                    result: false
                })
            }
            cubes = []
        } else if (isPayDividends(action) && action.metadata) {
            const payouts = Object.entries(action.metadata.payouts).map(
                ([playerId, amount]) => `${name(playerId)} $${amount}`
            )
            line(action, `Dividends: ${payouts.join(', ')}`, true)
        } else if (isPass(action)) {
            line(action, `${name(action.playerId)} passed`)
        } else if (isEndGame(action) && action.metadata) {
            line(action, END_LINES[action.metadata.cause], true)
        }
    }
    return lines
}

// Every turn so far, oldest first, each with its lines.
export function historyTurns(
    actions: readonly GameAction[],
    board: BoardMap,
    name: PlayerNamer
): HistoryTurn[] {
    const byTurn = new Map<number, GameAction[]>()
    for (const action of actions) {
        const turn = recordedTurn(action)
        if (turn === undefined) continue
        byTurn.set(turn, [...(byTurn.get(turn) ?? []), action])
    }
    return [...byTurn.entries()]
        .sort(([a], [b]) => a - b)
        .map(([turn, turnActions]) => {
            const chooser = turnActions.find(
                (action) => TURN_ACTIONS.includes(action.type) && action.playerId !== undefined
            )?.playerId
            const lines = turnLines(turnActions, board, name)
            const build = turnActions.find(isFinishBuild)
            const summary =
                lines.find((line) => line.key === build?.id)?.text ?? lines.at(-1)?.text ?? ''
            return {
                key: `turn-${turn}`,
                turn,
                title: chooser === undefined ? `Turn ${turn}` : `Turn ${turn} · ${name(chooser)}`,
                lines,
                summary
            }
        })
}
