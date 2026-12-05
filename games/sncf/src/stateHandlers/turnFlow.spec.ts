import {
    assertExists,
    getPrng,
    latestPlayerUndoTarget,
    shuffle,
    Visibility,
    type GameAction,
    type RandomFunction
} from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { isEndGame } from '../actions/endGame.js'
import type { HexId } from '../data/hexes.js'
import { openingDraw } from '../data/playerCounts.js'
import { RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import { SncfRuntime } from '../definition/runtime.js'
import { MachineState } from '../definition/states.js'
import { HydratedSncfGameState, type SncfProjectedState, type Track } from '../model/gameState.js'
import { holdingOf, type Shares } from '../model/playerState.js'
import { emptyBoxCount } from '../rules/supply.js'
import { hasAnAction, surelyHasASale } from '../rules/turn.js'
import { FIXTURE_MARSEILLE_HEX, FIXTURE_SUBURB_HEXES, RUHR_HEX } from '../testing/fixtureMap.js'
import {
    buildState,
    canonicalOf,
    engine,
    fixturePlayerIds,
    offeredTo,
    runAction,
    seatView,
    startedTable,
    type ActionRun,
    type StateRecipe
} from '../testing/fixtures.js'
import { cubeAccountingErrors } from '../testing/invariants.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

type Fields = { type: ActionType; playerId: string } & Record<string, unknown>

// The railroad that setup started in the suburb.
function railroadIn(state: HydratedSncfGameState, hexId: HexId): RailroadId {
    const [railroadId] = state.track[hexId] ?? []
    assertExists(railroadId, `No railroad starts in ${hexId}`)
    return railroadId
}

// A sale and a buy for the seat: its first colour held, then the first other colour in a box.
function saleAndBuy(state: HydratedSncfGameState, playerId: string): Fields[] {
    const shares = state.getPlayerState(playerId).shares ?? {}
    const sold = RAILROAD_IDS.find((railroadId) => (shares[railroadId] ?? 0) > 0)
    assertExists(sold, `${playerId} holds a share`)
    const bought = RAILROAD_IDS.find(
        (railroadId) => railroadId !== sold && state.boxes[railroadId] > 0
    )
    assertExists(bought, 'Some other box holds a share')
    return [
        { type: ActionType.SellShare, playerId, railroadId: sold },
        { type: ActionType.BuyShares, playerId, railroadId: bought, count: 1 }
    ]
}

function build(playerId: string, railroadId: RailroadId, hexIds: readonly string[]): Fields[] {
    return [
        { type: ActionType.ChooseBuild, playerId, railroadId },
        ...hexIds.map((hexId) => ({ type: ActionType.BuildTrack, playerId, hexId })),
        { type: ActionType.EndBuild, playerId }
    ]
}

// Plays one turn's actions, checking before each that the engine offers the turn seat that action
// and every other seat nothing.
function playTurn(state: HydratedSncfGameState, turn: readonly Fields[]): ActionRun[] {
    const runs: ActionRun[] = []
    let current = state
    for (const fields of turn) {
        expect(current.activePlayerIds).toEqual([fields.playerId])
        expect(offeredTo(current, fields.playerId)).toContain(fields.type)
        for (const other of current.turnManager.turnOrder) {
            if (other !== fields.playerId) {
                expect(offeredTo(current, other)).toEqual([])
            }
        }
        const run = runAction(current, fields)
        runs.push(run)
        current = run.after
    }
    return runs
}

describe('the turn, from setup to the end (The Turn, End of the Game)', () => {
    it('walks a game from setup through builds and sales, seat by seat, to the end', () => {
        let state = startedTable(4).state
        expect(state.machineState).toBe(MachineState.ChoosingAction)
        const north = railroadIn(state, 'hex.fr.2-2')
        const east = railroadIn(state, 'hex.fr.3-3')
        const south = railroadIn(state, 'hex.fr.2-6')

        const turns: (() => Fields[])[] = [
            () => build('dana', north, ['hex.fr.3-1', 'hex.fr.4-0']),
            () => saleAndBuy(state, 'rhys'),
            () => build('ann', east, ['hex.fr.4-2']),
            () => saleAndBuy(state, 'tovah'),
            () => saleAndBuy(state, 'dana'),
            () => build('rhys', south, ['hex.fr.3-7']),
            () => build('ann', south, [FIXTURE_MARSEILLE_HEX])
        ]
        const nextSeats = ['rhys', 'ann', 'tovah', 'dana', 'rhys', 'ann']
        const history: GameAction[] = []
        for (const [index, turn] of turns.entries()) {
            const runs = playTurn(state, turn())
            history.push(...runs.flatMap((run) => run.processed))
            const last = runs.at(-1)
            assertExists(last, 'A turn has actions')
            state = last.after
            expect(cubeAccountingErrors(state)).toEqual([])
            const nextSeat = nextSeats[index]
            if (nextSeat !== undefined) {
                expect(state.machineState).toBe(MachineState.ChoosingAction)
                expect(state.activePlayerIds).toEqual([nextSeat])
                expect(state.result).toBeUndefined()
            }
        }

        expect(state.machineState).toBe(MachineState.EndOfGame)
        expect(state.activePlayerIds).toEqual([])
        expect(state.winningPlayerIds).toHaveLength(1)
        expect(history.at(-1)?.type).toBe(ActionType.EndGame)
        expect(history.filter((action) => isEndGame(action))).toHaveLength(1)
        expect(state.turnManager.series.map((turn) => turn.playerId)).toEqual([
            'dana',
            'rhys',
            'ann',
            'tovah',
            'dana',
            'rhys',
            'ann'
        ])
        expect(state.turnManager.series.every((turn) => turn.end !== undefined)).toBe(true)
    })

    it('lets a seat undo its own actions within its turn, and none of the turn before once the next seat acts (rules-interpretations: Undo)', () => {
        const state = startedTable(4).state
        const north = railroadIn(state, 'hex.fr.2-2')
        const chose = runAction(state, {
            type: ActionType.ChooseBuild,
            playerId: 'dana',
            railroadId: north
        })
        const built = runAction(chose.after, {
            type: ActionType.BuildTrack,
            playerId: 'dana',
            hexId: 'hex.fr.3-1'
        })
        const history = [...chose.processed, ...built.processed]
        expect(latestPlayerUndoTarget(history, 'dana')?.type).toBe(ActionType.BuildTrack)

        const undone = built.processed
            .toReversed()
            .reduce<SncfProjectedState>(
                (undoing, action) => engine.undoProcessedAction({ state: undoing, action }),
                canonicalOf(built.after)
            )
        expect(undone).toMatchObject({
            machineState: MachineState.Building,
            track: chose.after.track,
            building: { railroadId: north, placed: 0 },
            boxes: chose.after.boxes
        })

        const ended = runAction(built.after, { type: ActionType.EndBuild, playerId: 'dana' })
        const rhysTurn = saleAndBuy(ended.after, 'rhys')
        const [rhysSale] = rhysTurn
        assertExists(rhysSale, 'Rhys sells')
        const sold = runAction(ended.after, rhysSale)
        const later = [...history, ...ended.processed, ...sold.processed]
        expect(latestPlayerUndoTarget(later, 'dana')).toBeUndefined()
        expect(latestPlayerUndoTarget(later, 'rhys')?.type).toBe(ActionType.SellShare)
    })
})

// Each railroad in its suburb, as setup leaves it.
const SUBURB_STARTS: Track = Object.fromEntries(
    FIXTURE_SUBURB_HEXES.map((hexId, index) => [hexId, [RAILROAD_IDS[index]]])
)

// A France position at a turn's start: up to four boxes empty (five would have ended the game) and
// each seat holding at least its opening draw, every cube accounted for.
function randomPosition(random: RandomFunction) {
    const playerCount = 3 + Math.floor(random() * 4)
    const playerIds = fixturePlayerIds(playerCount)
    const draw = openingDraw(playerCount)
    const colours = [...RAILROAD_IDS]
    shuffle(colours, random)
    const emptied = new Set(colours.slice(0, Math.floor(random() * 5)))
    // Each colour's 31 cubes beyond its marker and its suburb start: in its box, or held. A box
    // that is not empty leaves at least six held, so even four seats' draws of eight can be dealt.
    const held = RAILROAD_IDS.flatMap((railroadId) => {
        const boxed = emptied.has(railroadId) ? 0 : 1 + Math.floor(random() * 25)
        return Array.from({ length: 31 - boxed }, () => railroadId)
    })
    shuffle(held, random)
    const holdings = playerIds.map(() => held.splice(0, draw))
    for (const railroadId of held) {
        holdings[Math.floor(random() * playerCount)].push(railroadId)
    }
    const shares: Record<string, Shares> = Object.fromEntries(
        playerIds.map((playerId, seat) => [playerId, holdingOf(holdings[seat])])
    )
    return { state: buildState({ playerCount, track: SUBURB_STARTS, shares }), draw }
}

// The state as the seat sees it, guarded as the engine guards a seat's own play: reading another
// seat's hidden holdings throws.
function guardedView(state: HydratedSncfGameState, playerId: string): HydratedSncfGameState {
    const { game } = startedTable(state.players.length)
    return SncfRuntime.visibility.state.guardForExecution(
        new HydratedSncfGameState(seatView(state, playerId)),
        { kind: 'player', playerId },
        { config: game.config }
    )
}

describe('a seat with no action at all (The Turn)', () => {
    it('never happens on France: in 300 random positions every seat has a sale, known from public counts alone (rules-interpretations: No action at all)', () => {
        const random = getPrng(23)
        for (let position = 0; position < 300; position++) {
            const { state, draw } = randomPosition(random)
            expect(cubeAccountingErrors(state)).toEqual([])
            expect(emptyBoxCount(state)).toBeLessThanOrEqual(4)
            const [first, second] = state.turnManager.turnOrder
            assertExists(first, 'A seat')
            assertExists(second, 'Another seat')
            for (const playerId of state.turnManager.turnOrder) {
                expect(state.getPlayerState(playerId).shareCount).toBeGreaterThanOrEqual(draw)
                const otherSeat = playerId === first ? second : first
                const view = guardedView(state, otherSeat)
                expect(surelyHasASale(view, playerId)).toBe(true)
                expect(hasAnAction(view, playerId)).toBe(true)
            }
        }
    })

    it('reads a seat’s own holdings only when the public counts cannot settle it', () => {
        // Germany: red started on the island of Ruhr, so nothing to build; every other box empty,
        // so nothing to start; one box with shares.
        const state = buildState({
            mapId: 'map.de',
            track: { [RUHR_HEX]: ['railroad.red'] },
            shares: { dana: { 'railroad.red': 2 }, rhys: { 'railroad.blue': 1 } },
            boxes: Object.fromEntries(
                RAILROAD_IDS.map((railroadId) => [
                    railroadId,
                    railroadId === 'railroad.red' ? 5 : 0
                ])
            )
        })
        expect(surelyHasASale(state, 'rhys')).toBe(false)
        expect(hasAnAction(state, 'rhys')).toBe(true)
        expect(hasAnAction(state, 'dana')).toBe(false)
        expect(() => hasAnAction(guardedView(state, 'dana'), 'rhys')).toThrow(
            Visibility.UnavailableProjectedValueError
        )
    })

    it('counts Start a Railroad as an action, from public counts alone (Germany)', () => {
        // Red is on the island of Ruhr, so nothing builds, and Rhys holds no share; but blue has
        // cubes and Berlin lies 4 or more hexes from Ruhr.
        const recipe: StateRecipe = {
            mapId: 'map.de',
            track: { [RUHR_HEX]: ['railroad.red'] },
            shares: { dana: { 'railroad.red': 2 } },
            boxes: Object.fromEntries(
                RAILROAD_IDS.map((railroadId) => [
                    railroadId,
                    railroadId === 'railroad.blue' ? 3 : 0
                ])
            )
        }
        expect(hasAnAction(guardedView(buildState(recipe), 'dana'), 'rhys')).toBe(true)
        expect(offeredTo(buildState({ ...recipe, currentPlayerId: 'rhys' }), 'rhys')).toEqual([
            ActionType.StartRailroad
        ])
    })

    it('ends the game when the next seat has no action at all, a safeguard France never reaches', () => {
        // Germany: red started on the island of Ruhr, so nothing to build; after Dana buys the last
        // blue, no unstarted railroad has a cube to start with; and Rhys holds no share to sell.
        // Main and Harz can still be started in, so Germany's own end check stays quiet.
        const state = buildState({
            mapId: 'map.de',
            track: { [RUHR_HEX]: ['railroad.red'] },
            shares: { dana: { 'railroad.red': 2 }, ann: { 'railroad.green': 1 } },
            boxes: Object.fromEntries(
                RAILROAD_IDS.map((railroadId) => [
                    railroadId,
                    railroadId === 'railroad.blue' ? 1 : 0
                ])
            )
        })
        const sold = runAction(state, {
            type: ActionType.SellShare,
            playerId: 'dana',
            railroadId: 'railroad.red'
        })
        const bought = runAction(sold.after, {
            type: ActionType.BuyShares,
            playerId: 'dana',
            railroadId: 'railroad.blue',
            count: 1
        })
        expect(bought.processed.map((action) => action.type)).toEqual([
            ActionType.BuyShares,
            ActionType.EndGame
        ])
        expect(bought.processed.at(-1)).toMatchObject({ metadata: { triggers: ['no-action'] } })
        expect(bought.after.machineState).toBe(MachineState.EndOfGame)
    })
})
