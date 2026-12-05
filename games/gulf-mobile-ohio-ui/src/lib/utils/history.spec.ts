import { describe, expect, it } from 'vitest'
import { assertExists, type GameAction } from '@tabletop/common'
import {
    ActionType,
    MachineState,
    cubeVpTotal,
    isAwardShare,
    isCancelCharter,
    isChooseColour,
    isEndGame,
    isFinishBuild,
    isPass,
    isPayDividends,
    isPlaceCube,
    type BoardMap
} from '@tabletop/gulf-mobile-ohio'
import { tableWhere } from '$lib/testing/scriptedPlay.js'
import { hydrated, useLargeBoard, type PlayedTable } from '$lib/testing/sessionHarness.js'
import { historyTurns, recordedTurn, TOLD_ACTIONS, type HistoryTurn } from './history.js'

useLargeBoard()

const NAMES: Record<string, string> = {
    dana: 'Dana',
    rhys: 'Rhys',
    ann: 'Ann',
    tovah: 'Tovah',
    imre: 'Imre'
}
const name = (playerId: string) => NAMES[playerId] ?? playerId

function turnsOf(table: PlayedTable): { turns: HistoryTurn[]; board: BoardMap } {
    const board = hydrated(table).board
    return { turns: historyTurns(table.actions, board, name), board }
}

function linesOf(turns: HistoryTurn[]): Map<string, string> {
    return new Map(turns.flatMap((turn) => turn.lines.map((line) => [line.key, line.text])))
}

function lineFor(turns: HistoryTurn[], action: GameAction): string {
    const text = linesOf(turns).get(action.id)
    assertExists(text, `No line tells ${action.type} ${action.id}`)
    return text
}

// The cubes a build placed: the PlaceCubes since the action before its first cube that is not one.
function cubesBefore(actions: readonly GameAction[], finish: GameAction) {
    const index = actions.indexOf(finish)
    const cubes = []
    for (let at = index - 1; at >= 0 && isPlaceCube(actions[at]); at--) {
        const cube = actions[at]
        if (isPlaceCube(cube)) cubes.unshift(cube)
    }
    return cubes
}

const ended = () => tableWhere((table) => table.state.machineState === MachineState.Ended)

describe('the history', () => {
    it('heads each turn by its number and the player who chose its action, from the actions', () => {
        const table = ended()
        const { turns } = turnsOf(table)
        const series = hydrated(table).turnManager.series
        expect(turns.map((turn) => turn.turn)).toEqual(series.map((_, index) => index + 1))
        expect(turns.map((turn) => turn.title)).toEqual(
            series.map((turn, index) => `Turn ${index + 1} · ${name(turn.playerId)}`)
        )
        for (const action of table.actions) {
            const turn = turns.find((candidate) => candidate.turn === recordedTurn(action))
            expect(turn, `${action.type} records its turn`).toBeDefined()
        }
    })

    it('tells an auction’s winner and price, then the charter’s colour', () => {
        const table = ended()
        const { turns, board } = turnsOf(table)
        const award = table.actions.find(
            (action) => isAwardShare(action) && action.metadata?.share === 'charter'
        )
        if (!isAwardShare(award) || !award.metadata) throw new Error('No charter was won')
        const abbreviation = board.railroad(award.metadata.railroadId).abbreviation
        expect(lineFor(turns, award)).toBe(
            `${name(award.playerId)} won the ${abbreviation} Charter for $${award.metadata.price}`
        )
        const colour = table.actions.slice(table.actions.indexOf(award)).find(isChooseColour)
        assertExists(colour, 'The charter took a colour')
        expect(lineFor(turns, colour)).toMatch(
            new RegExp(`^${abbreviation} is (Green|Yellow|Red|Blue|Black|Purple)$`)
        )
        expect(lineFor(turns, colour).toLowerCase()).toBe(
            `${abbreviation.toLowerCase()} is ${colour.colour}`
        )
        const common = table.actions.find(
            (action) => isAwardShare(action) && action.metadata?.share === 'common'
        )
        if (!isAwardShare(common) || !common.metadata) throw new Error('No Common was won')
        expect(lineFor(turns, common)).toBe(
            `${name(common.playerId)} won the ${board.railroad(common.metadata.railroadId).abbreviation} Common for $${common.metadata.price}`
        )
    })

    it('tells a build with each city and its VP, the rural cubes and the total', () => {
        const table = ended()
        const { turns, board } = turnsOf(table)
        const finish = table.actions.find(
            (action) =>
                isFinishBuild(action) &&
                cubesBefore(table.actions, action).some((cube) => board.cityIn(cube.hexId)) &&
                cubesBefore(table.actions, action).some((cube) => !board.cityIn(cube.hexId))
        )
        if (!isFinishBuild(finish) || !finish.metadata) throw new Error('No build of both kinds')
        const cubes = cubesBefore(table.actions, finish)
        const cities = cubes.flatMap((cube) => {
            const cityId = board.cityIn(cube.hexId)
            const vp = cube.metadata ? cubeVpTotal(cube.metadata.vp) : 0
            return cityId ? [`${board.city(cityId).name} +${vp}`] : []
        })
        const rural = cubes.filter((cube) => !board.cityIn(cube.hexId)).length
        const total = cubes.reduce(
            (sum, cube) => sum + (cube.metadata ? cubeVpTotal(cube.metadata.vp) : 0),
            0
        )
        const president = finish.metadata.kind === 'presidential' ? ' (President)' : ''
        expect(lineFor(turns, finish)).toBe(
            `${name(finish.playerId)} built ${board.railroad(finish.metadata.railroadId).abbreviation} ×${cubes.length}${president} · ${[...cities, `${rural} rural`].join(', ')} · ${total} VP`
        )
    })

    it('marks a presidential build, and tells a build with no cube as built nothing', () => {
        const table = tableWhere(
            (played) =>
                played.actions.some(
                    (action) =>
                        isFinishBuild(action) &&
                        action.metadata?.kind === 'presidential' &&
                        cubesBefore(played.actions, action).length > 0
                ) &&
                played.actions.some(
                    (action) =>
                        isFinishBuild(action) && cubesBefore(played.actions, action).length === 0
                )
        )
        const { turns } = turnsOf(table)
        const presidential = table.actions.find(
            (action) => isFinishBuild(action) && action.metadata?.kind === 'presidential'
        )
        assertExists(presidential, 'A presidential build')
        expect(lineFor(turns, presidential)).toMatch(/ ×\d+ \(President\) · /)
        const nothing = table.actions.find(
            (action) => isFinishBuild(action) && cubesBefore(table.actions, action).length === 0
        )
        assertExists(nothing, 'A build with no cube')
        expect(lineFor(turns, nothing)).toBe(`${name(nothing.playerId ?? '')} built nothing`)
    })

    it('tells the railroads a build made available, a pass and a cancelled charter', () => {
        const table = tableWhere(
            (played) =>
                played.actions.some(isCancelCharter) &&
                played.actions.some(isPass) &&
                played.actions.some(
                    (action) =>
                        isPlaceCube(action) && (action.metadata?.madeAvailable.length ?? 0) > 0
                )
        )
        const { turns, board } = turnsOf(table)
        const lines = [...linesOf(turns).values()]
        const opened = table.actions.find(
            (action) => isPlaceCube(action) && (action.metadata?.madeAvailable.length ?? 0) > 0
        )
        if (!isPlaceCube(opened) || !opened.metadata)
            throw new Error('No railroad was made available')
        const [first] = opened.metadata.madeAvailable
        expect(
            lines.some(
                (line) =>
                    line.startsWith('Available: ') && line.includes(board.railroad(first).name)
            )
        ).toBe(true)
        const pass = table.actions.find(isPass)
        assertExists(pass, 'A pass')
        expect(lineFor(turns, pass)).toBe(`${name(pass.playerId)} passed`)
        const cancelled = table.actions.find(isCancelCharter)
        if (!isCancelCharter(cancelled) || !cancelled.metadata)
            throw new Error('No charter cancelled')
        expect(lineFor(turns, cancelled)).toBe(
            `${board.railroad(cancelled.metadata.railroadId).abbreviation} charter cancelled`
        )
    })

    it('tells dividends per player and the end as results', () => {
        const table = ended()
        const { turns } = turnsOf(table)
        const results = turns.flatMap((turn) => turn.lines.filter((line) => line.result))
        const dividends = table.actions.find(isPayDividends)
        if (!isPayDividends(dividends) || !dividends.metadata) throw new Error('No dividends')
        expect(lineFor(turns, dividends)).toBe(
            `Dividends: ${Object.entries(dividends.metadata.payouts)
                .map(([playerId, amount]) => `${name(playerId)} $${amount}`)
                .join(', ')}`
        )
        const end = table.actions.find(isEndGame)
        if (!isEndGame(end) || !end.metadata) throw new Error('No end')
        expect(lineFor(turns, end)).toBe(
            end.metadata.cause === 'six-colours'
                ? 'Six colours on the map · game over'
                : 'Everyone passed · game over'
        )
        expect(results.map((line) => line.key)).toEqual(
            table.actions
                .filter((action) => isPayDividends(action) || isEndGame(action))
                .map((action) => action.id)
        )
        expect(turns.at(-1)?.lines.at(-1)?.key).toBe(end.id)
    })

    it('tells every action once at most, leaving bids, drop-outs and choices to their lines', () => {
        const table = ended()
        const { turns } = turnsOf(table)
        const keys = turns.flatMap((turn) => turn.lines.map((line) => line.key))
        expect(new Set(keys).size).toBe(keys.length)
        const told = new Set(keys)
        for (const action of table.actions) {
            if (isPlaceCube(action)) continue
            expect(told.has(action.id), `${action.type} ${action.id}`).toBe(
                TOLD_ACTIONS.includes(action.type)
            )
        }
        expect(table.actions.some((action) => action.type === ActionType.PlaceBid)).toBe(true)
    })

    it('folds a turn to its build, else its last line', () => {
        const table = ended()
        const { turns } = turnsOf(table)
        for (const turn of turns) {
            const build = turn.lines.find((line) => /\bbuilt\b/.test(line.text))
            expect(turn.summary).toBe(build?.text ?? turn.lines.at(-1)?.text ?? '')
        }
    })
})
