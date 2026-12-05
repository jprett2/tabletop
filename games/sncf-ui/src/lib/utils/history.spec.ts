import { describe, expect, it } from 'vitest'
import {
    ActionType,
    boardMap,
    buildableRailroads,
    isFinishBuild,
    legalPlacements,
    sellableRailroads,
    startCities,
    startableRailroads,
    type HexId,
    type RailroadId
} from '@tabletop/sncf'
import { act, hydrated, startTable, type PlayedTable } from '$lib/testing/sessionHarness.js'
import { SCENARIO_RECIPES, positionsOf, scenarioPosition } from '$lib/testing/scenarios.js'
import {
    historyRounds,
    lineForAction,
    lineText,
    roundSummary,
    setupLines,
    type HistoryLine,
    type HistoryRound
} from './history.js'

const NAMES: Record<string, string> = {
    dana: 'Dana',
    rhys: 'Rhys',
    ann: 'Ann',
    tovah: 'Tovah'
}
const nameOf = (playerId: string) => NAMES[playerId] ?? playerId

function rounds(table: PlayedTable): HistoryRound[] {
    return historyRounds(table.actions, boardMap(table.state.mapId), nameOf)
}

function textOf(line: HistoryLine | undefined): string {
    return line ? lineText(line) : ''
}

function texts(table: PlayedTable): string[] {
    return rounds(table).flatMap((round) => round.lines.map(lineText))
}

const france = boardMap('map.fr')

// A railroad and a city hex it can enter with the first track of the game.
function cityBuild(table: PlayedTable): { railroadId: RailroadId; hexId: HexId; name: string } {
    const state = hydrated(table)
    for (const railroadId of buildableRailroads(france, state)) {
        for (const hexId of legalPlacements(france, state, railroadId)) {
            const city = france.cityIn(hexId)
            if (city && city.id !== 'city.fr.marseille') {
                return { railroadId, hexId, name: city.name }
            }
        }
    }
    throw Error('No city in reach')
}

function nameOfRailroad(railroadId: RailroadId): string {
    const name = railroadId.replace('railroad.', '')
    return name.charAt(0).toUpperCase() + name.slice(1)
}

describe('history', () => {
    it('describes a build as it is picked, as each track goes down with what a city gained, and once it ends', () => {
        let table = startTable(4)
        const { railroadId, hexId, name } = cityBuild(table)
        const railroad = nameOfRailroad(railroadId)
        table = act(table, { type: ActionType.ChooseBuild, railroadId })
        expect(texts(table)).toEqual([`Dana building ${railroad}`])
        table = act(table, { type: ActionType.BuildTrack, hexId })
        const points = hydrated(table).points[railroadId]
        expect(texts(table)).toEqual([`Dana built ${railroad} ×1 · ${name} +${points}`])
        expect(rounds(table)[0]?.lines[0]?.gained).toBe(true)
        table = act(table, { type: ActionType.EndBuild })
        expect(texts(table)).toEqual([`Dana built ${railroad} ×1 · ${name} +${points}`])
        expect(rounds(table)[0]?.built).toBe(1)
    })

    it('describes a build that finished by itself by the track it placed', () => {
        const games = Array.from({ length: 20 }, (_, seed) => [
            ...positionsOf('history', 'map.fr', seed + 1, 'cities')
        ])
        for (const position of games.flatMap((positions) => positions.slice(-1))) {
            const finish = position.actions.findLast(isFinishBuild)
            if (!finish?.metadata) continue
            const line = rounds(position)
                .flatMap((round) => round.lines)
                .find((candidate) => candidate.key === `turn-${finish.metadata?.turn}`)
            expect(textOf(line)).toMatch(
                new RegExp(
                    `^${nameOf(finish.playerId ?? '')} built ${nameOfRailroad(finish.metadata.railroadId)} ×${finish.metadata.placed}`
                )
            )
            return
        }
        throw Error('No build finished by itself')
    })

    it('describes a sale, then the sale and its buy as one line, the count shown only for two', () => {
        let table = startTable(4)
        const state = hydrated(table)
        const [sold] = sellableRailroads(state, 'dana')
        if (!sold) throw Error('Nothing to sell')
        table = act(table, { type: ActionType.SellShare, railroadId: sold })
        expect(texts(table)).toEqual([`Dana sold ${nameOfRailroad(sold)}`])
        const bought = (['railroad.red', 'railroad.blue'] as const).find((id) => id !== sold)
        if (!bought) throw Error('Nothing to buy')
        const two = act(table, { type: ActionType.BuyShares, railroadId: bought, count: 2 })
        expect(texts(two)).toEqual([
            `Dana sold ${nameOfRailroad(sold)} · bought ${nameOfRailroad(bought)} ×2`
        ])
        const one = act(table, { type: ActionType.BuyShares, railroadId: bought, count: 1 })
        expect(texts(one)).toEqual([
            `Dana sold ${nameOfRailroad(sold)} · bought ${nameOfRailroad(bought)}`
        ])
        expect(rounds(one)[0]?.traded).toBe(1)
        expect(rounds(one)[0]?.lines[0]?.gained).toBe(false)
    })

    it('describes a start on Germany with what its city gave', () => {
        let table = startTable(4, 'map.de')
        const germany = boardMap('map.de')
        const state = hydrated(table)
        const [railroadId] = startableRailroads(state)
        const [cityId] = startCities(germany, state.track)
        if (!railroadId || !cityId) throw Error('No start')
        table = act(table, { type: ActionType.StartRailroad, railroadId, cityId })
        const points = hydrated(table).points[railroadId]
        const city = germany.city(cityId).name
        expect(texts(table)).toEqual([
            `Dana started ${nameOfRailroad(railroadId)} · ${points > 0 ? `${city} +${points}` : city}`
        ])
        expect(rounds(table)[0]?.started).toBe(1)
        const [first] = rounds(table)
        expect(first && roundSummary(first)).toBe('1 started · 0 built · 0 traded')
    })

    it('ends with the winner, in the last round', () => {
        const recipe = SCENARIO_RECIPES.find((candidate) => candidate.slug === 'end-with-a-penalty')
        if (!recipe) throw Error('No end scenario')
        const ended = scenarioPosition(recipe)
        const last = rounds(ended).at(-1)
        expect(last?.lines.at(-1)?.kind).toBe('end')
        expect(textOf(last?.lines.at(-1))).toBe(
            `Game over: ${nameOf(ended.state.winningPlayerIds[0] ?? '')} wins`
        )
    })

    it('groups each turn in the round its actions record, one line a turn, whatever actions are loaded', () => {
        const recipe = SCENARIO_RECIPES.find((candidate) => candidate.slug === 'end-with-a-penalty')
        if (!recipe) throw Error('No end scenario')
        const ended = scenarioPosition(recipe)
        const whole = rounds(ended)
        expect(whole.map((round) => round.round)).toEqual(
            Array.from({ length: whole.length }, (_, index) => index + 1)
        )
        // Each round holds a turn for every seat, the end aside.
        for (const round of whole.slice(0, -1)) {
            expect(round.lines).toHaveLength(4)
        }
        // With the first rounds' actions left out, the rest keep their rounds.
        const later = { ...ended, actions: ended.actions.slice(40) }
        const partial = rounds(later)
        for (const round of partial.slice(1)) {
            expect(round.lines.map(lineText)).toEqual(
                whole.find((candidate) => candidate.round === round.round)?.lines.map(lineText)
            )
        }
    })

    it('sums up a collapsed round by builds and trades', () => {
        expect(roundSummary({ round: 2, lines: [], built: 2, traded: 2, started: 0 })).toBe(
            '2 built · 2 traded'
        )
    })

    it('names what setup did: on France the suburbs and the draw, on Germany the draw', () => {
        expect(setupLines(france)).toEqual([
            'Railroads placed in the suburbs',
            'Opening shares drawn'
        ])
        expect(setupLines(boardMap('map.de'))).toEqual(['Opening shares drawn'])
    })

    it('finds the line of the turn an action belongs to', () => {
        let table = startTable(4)
        const [sold] = sellableRailroads(hydrated(table), 'dana')
        if (!sold) throw Error('Nothing to sell')
        table = act(table, { type: ActionType.SellShare, railroadId: sold })
        const { railroadId } = cityBuild(table)
        table = act(table, {
            type: ActionType.BuyShares,
            railroadId: railroadId === sold ? 'railroad.black' : railroadId,
            count: 1
        })
        const rhys = act(table, {
            type: ActionType.ChooseBuild,
            railroadId: cityBuild(table).railroadId
        })
        const all = rounds(rhys)
        expect(textOf(lineForAction(all, rhys.actions[0]))).toMatch(/^Dana sold/)
        expect(textOf(lineForAction(all, rhys.actions.at(-1)))).toMatch(/^Rhys building/)
    })
})
