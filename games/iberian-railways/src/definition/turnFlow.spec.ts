import { ActionSource, latestPlayerUndoTarget, type GameAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { isBuildNothing } from '../actions/buildNothing.js'
import { isBuildTrack } from '../actions/buildTrack.js'
import { isBuyNothing } from '../actions/buyNothing.js'
import { isChooseAction } from '../actions/chooseAction.js'
import { isCollectIncome } from '../actions/collectIncome.js'
import { isEndTurn } from '../actions/endTurn.js'
import { isKeepLoans } from '../actions/keepLoans.js'
import { isPayInterest } from '../actions/payInterest.js'
import { isPayOffLoan } from '../actions/payOffLoan.js'
import { isPurchaseInterest } from '../actions/purchaseInterest.js'
import { ActionSpace } from '../data/actionSpaces.js'
import { BUSINESS_INTERESTS } from '../data/cards.js'
import type { HexId } from '../data/hexes.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'
import { BK } from '../testing/iberianHexes.js'
import {
    engine,
    freshState,
    runAction,
    seatIds,
    stateWithPlayers,
    type PlayerChanges
} from '../testing/fixtures.js'
import { ActionType } from './actions.js'
import { IberianRailwaysRuntime } from './runtime.js'
import { MachineState } from './states.js'

type Move =
    | { type: ActionType.BuildTrack; hexes: HexId[] }
    | { type: ActionType.PurchaseInterest; cardId: string }

// The round an action records, read through its own type.
function roundOf(action: GameAction): number | undefined {
    if (isCollectIncome(action) || isPayInterest(action) || isEndTurn(action)) {
        return action.metadata?.round
    }
    if (
        isChooseAction(action) ||
        isBuildNothing(action) ||
        isBuyNothing(action) ||
        isKeepLoans(action) ||
        isPayOffLoan(action)
    ) {
        return action.metadata?.round
    }
    if (isBuildTrack(action) || isPurchaseInterest(action)) {
        return action.metadata?.round
    }
    return undefined
}

// A game played through the engine one user action at a time, keeping every processed action.
class Table {
    readonly history: GameAction[] = []

    constructor(public state: HydratedIberianRailwaysGameState) {}

    act(fields: { type: ActionType; playerId: string } & Record<string, unknown>) {
        const run = runAction(this.state, fields)
        this.history.push(...run.processed)
        this.state = run.after
        return run
    }

    // The turn player chooses a box, makes the move or does nothing, and keeps their loans if
    // the pay-off is offered. Returns who played.
    turn(space: ActionSpace, move?: Move): string {
        const playerId = this.state.turnPlayerId()
        this.act({ type: ActionType.ChooseAction, playerId, space })
        const nothing =
            space === ActionSpace.Purchase ? ActionType.BuyNothing : ActionType.BuildNothing
        this.act({ playerId, ...(move ?? { type: nothing }) })
        if (this.state.machineState === MachineState.PayingOff) {
            this.act({ type: ActionType.KeepLoans, playerId })
        }
        return playerId
    }

    userActions(): GameAction[] {
        return this.history.filter((action) => action.source === ActionSource.User)
    }
}

function seatedTable(playerCount: number): Table {
    return new Table(
        freshState(playerCount, { startingPositions: { playerIds: seatIds(playerCount) } })
    )
}

describe('turn order and rounds (rules-interpretations.md, Turn order)', () => {
    it('plays a scripted three-player opening through three full rounds in seat order', () => {
        const table = seatedTable(3)
        const players = [
            table.turn(ActionSpace.Start, {
                type: ActionType.BuildTrack,
                hexes: [BK.lisbon, BK.plainLisbonEvora, BK.evora]
            }),
            table.turn(ActionSpace.Start, {
                type: ActionType.BuildTrack,
                hexes: [BK.outerMadridBesideToledo, BK.toledo]
            }),
            table.turn(ActionSpace.Purchase, {
                type: ActionType.PurchaseInterest,
                cardId: BUSINESS_INTERESTS[0].id
            }),
            table.turn(ActionSpace.Purchase),
            table.turn(ActionSpace.Expand),
            table.turn(ActionSpace.Start),
            table.turn(ActionSpace.Start),
            table.turn(ActionSpace.Purchase),
            table.turn(ActionSpace.Expand)
        ]
        expect(players).toEqual([
            'dana',
            'rhys',
            'ann',
            'dana',
            'rhys',
            'ann',
            'dana',
            'rhys',
            'ann'
        ])

        const { state } = table
        expect(state.machineState).toBe(MachineState.ChoosingAction)
        expect(state.activePlayerIds).toEqual(['dana'])
        expect(state.track).toHaveLength(5)
        expect(state.cards[BUSINESS_INTERESTS[0].id]?.playerId).toBe('ann')
        expect(state.buildLimit).toBe(5)

        // Each round starts with Dana's choice and ends with the action before the next one.
        const roundStarts = table
            .userActions()
            .filter((action) => isChooseAction(action) && action.playerId === 'dana')
            .map((action) => action.index)
        const rounds = state.roundManager.series
        expect(rounds.map((round) => round.number)).toEqual([1, 2, 3, 4])
        expect(rounds.map((round) => round.start)).toEqual([...roundStarts, state.actionCount])
        expect(rounds.slice(0, 3).map((round) => round.end)).toEqual(
            rounds.slice(1).map((round) => round.start)
        )
        expect(rounds[3].end).toBeUndefined()
        expect(state.currentRoundNumber()).toBe(4)
        expect(state.turnManager.turnCounts).toEqual({ dana: 3, rhys: 3, ann: 3 })
    })

    it('records in every user action the round it was taken in', () => {
        const table = seatedTable(3)
        for (let turn = 0; turn < 7; turn++) {
            const { lastAction } = table.state.getPlayerState(table.state.turnPlayerId())
            table.turn(
                lastAction === ActionSpace.Purchase ? ActionSpace.Start : ActionSpace.Purchase
            )
        }
        const rounds = table.userActions().map((action) => [action.playerId, roundOf(action)])
        expect(rounds).toEqual([
            ['dana', 1],
            ['dana', 1],
            ['rhys', 1],
            ['rhys', 1],
            ['ann', 1],
            ['ann', 1],
            ['dana', 2],
            ['dana', 2],
            ['rhys', 2],
            ['rhys', 2],
            ['ann', 2],
            ['ann', 2],
            ['dana', 3],
            ['dana', 3]
        ])
    })

    it('records in every system action of a turn the round that turn was taken in', () => {
        const table = seatedTable(3)
        for (let turn = 0; turn < 7; turn++) {
            const { lastAction } = table.state.getPlayerState(table.state.turnPlayerId())
            table.turn(
                lastAction === ActionSpace.Purchase ? ActionSpace.Start : ActionSpace.Purchase
            )
        }
        const system = table.history.filter((action) => action.source !== ActionSource.User)
        expect(system.map((action) => [action.type, action.playerId, roundOf(action)])).toEqual(
            [
                ['dana', 1],
                ['rhys', 1],
                ['ann', 1],
                ['dana', 2],
                ['rhys', 2],
                ['ann', 2],
                ['dana', 3]
            ].flatMap(([playerId, round]) =>
                [ActionType.CollectIncome, ActionType.PayInterest, ActionType.EndTurn].map(
                    (type) => [type, playerId, round]
                )
            )
        )
    })

    it('skips a removed player, and the round turns at the next player still in the game', () => {
        const insolvent: PlayerChanges = { dana: { income: 5, loans: 16 } }
        const table = new Table(stateWithPlayers(insolvent))
        const players: string[] = []
        for (let turn = 0; turn < 5; turn++) {
            const { lastAction } = table.state.getPlayerState(table.state.turnPlayerId())
            players.push(
                table.turn(
                    lastAction === ActionSpace.Purchase ? ActionSpace.Start : ActionSpace.Purchase
                )
            )
        }
        expect(table.state.out).toEqual(['dana'])
        expect(players).toEqual(['dana', 'rhys', 'ann', 'tovah', 'rhys'])
        expect(
            table
                .userActions()
                .filter(isChooseAction)
                .map((action) => [action.playerId, roundOf(action)])
        ).toEqual([
            ['dana', 1],
            ['rhys', 1],
            ['ann', 1],
            ['tovah', 1],
            ['rhys', 2]
        ])
        expect(table.state.turnPlayerId()).toBe('ann')
    })
})

describe('undo (rules-interpretations.md, Turn order)', () => {
    it('lets a player take back their own action, with what followed it, until the next player acts', () => {
        const table = seatedTable(3)
        table.act({ type: ActionType.ChooseAction, playerId: 'dana', space: ActionSpace.Purchase })
        const before = table.state.dehydrate()
        const { processed, after } = table.act({ type: ActionType.BuyNothing, playerId: 'dana' })
        const [buyNothing] = processed
        expect(latestPlayerUndoTarget(table.history, 'dana')).toEqual(buyNothing)
        const undone = processed
            .toReversed()
            .reduce(
                (state, action) => engine.undoProcessedAction({ state, action }),
                after.dehydrate()
            )
        expect(undone).toEqual(before)

        table.act({ type: ActionType.ChooseAction, playerId: 'rhys', space: ActionSpace.Start })
        expect(latestPlayerUndoTarget(table.history, 'dana')).toBeUndefined()
        expect(latestPlayerUndoTarget(table.history, 'rhys')?.type).toBe(ActionType.ChooseAction)
    })

    it('rebuilds every action of the opening, user and system, through the hydrator', () => {
        const table = seatedTable(3)
        table.turn(ActionSpace.Start, {
            type: ActionType.BuildTrack,
            hexes: [BK.outerMadridBesideToledo, BK.toledo]
        })
        table.turn(ActionSpace.Purchase)
        for (const action of table.history) {
            expect(IberianRailwaysRuntime.hydrator.hydrateAction(action).dehydrate()).toEqual(
                action
            )
        }
    })
})
