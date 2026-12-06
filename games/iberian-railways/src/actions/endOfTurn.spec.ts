import { assert, type GameAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { ActionSpace } from '../data/actionSpaces.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type {
    IberianRailwaysGameState,
    HydratedIberianRailwaysGameState
} from '../model/gameState.js'
import { BK, cubesInFirstHexes } from '../testing/iberianHexes.js'
import { runAction, stateWithPlayers, type PlayerChanges } from '../testing/fixtures.js'
import { isCollectIncome } from './collectIncome.js'
import { isEndTurn, type EndTurnMetadata } from './endTurn.js'
import { isPayInterest } from './payInterest.js'

// Dana's turn after choosing Start, with whatever she has.
function building(
    players: PlayerChanges = {},
    changes: Partial<IberianRailwaysGameState> = {}
): HydratedIberianRailwaysGameState {
    return stateWithPlayers(
        { ...players, dana: { lastAction: ActionSpace.Start, ...players.dana } },
        { machineState: MachineState.Building, ...changes }
    )
}

const PAYS_CASH: PlayerChanges = { dana: { cash: 7 } }

function buildNothing(state: HydratedIberianRailwaysGameState, playerId = 'dana') {
    return runAction(state, { type: ActionType.BuildNothing, playerId })
}

// A two-cube Start from an outer Madrid hex into Toledo. Its $7 comes from cash where the spec
// gives Dana $7, so no loan leads to the pay-off.
function buildIntoToledo(state: HydratedIberianRailwaysGameState) {
    return runAction(state, {
        type: ActionType.BuildTrack,
        playerId: 'dana',
        hexes: [BK.outerMadridBesideToledo, BK.toledo]
    })
}

// The turn player chooses Purchase, or Start if that was their last action, and does nothing.
function passTurn(state: HydratedIberianRailwaysGameState): HydratedIberianRailwaysGameState {
    const playerId = state.turnPlayerId()
    const { lastAction } = state.getPlayerState(playerId)
    const space = lastAction === ActionSpace.Purchase ? ActionSpace.Start : ActionSpace.Purchase
    const chosen = runAction(state, { type: ActionType.ChooseAction, playerId, space }).after
    const type = space === ActionSpace.Purchase ? ActionType.BuyNothing : ActionType.BuildNothing
    return runAction(chosen, { type, playerId }).after
}

function endTurnOf(processed: GameAction[]): EndTurnMetadata {
    const endTurn = processed.find(isEndTurn)
    assert(endTurn?.metadata, 'The turn ended')
    return endTurn.metadata
}

describe('the end of a turn (rules-interpretations.md, End of a turn)', () => {
    it('pays income before interest, so income can pay the interest without a loan', () => {
        const { after, processed } = buildNothing(building({ dana: { income: 9, loans: 2 } }))
        expect(processed.map((action) => action.type)).toEqual([
            ActionType.BuildNothing,
            ActionType.CollectIncome,
            ActionType.PayInterest
        ])
        expect(processed.find(isCollectIncome)?.metadata).toEqual({ round: 1, amount: 9 })
        expect(processed.find(isPayInterest)?.metadata).toEqual({
            round: 1,
            interest: 2,
            loansTaken: 0,
            paid: 2,
            unpaid: 0
        })
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 7, loans: 2 })
    })

    it('takes a loan for interest the cash cannot pay, the loan raising the interest', () => {
        const { after, processed } = buildNothing(building({ dana: { cash: 3, loans: 6 } }))
        expect(processed.find(isPayInterest)?.metadata).toEqual({
            round: 1,
            interest: 8,
            loansTaken: 1,
            paid: 8,
            unpaid: 0
        })
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 0, loans: 7 })
    })

    it('pays this turn’s new income in this turn’s income step', () => {
        const { after, processed } = buildIntoToledo(building(PAYS_CASH))
        expect(processed.find(isCollectIncome)?.metadata).toEqual({ round: 1, amount: 8 })
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 8, income: 8, loans: 0 })
    })

    it('then passes the turn to the next player', () => {
        const { after } = buildNothing(building())
        expect(after.machineState).toBe(MachineState.ChoosingAction)
        expect(after.turnPlayerId()).toBe('rhys')
        expect(after.activePlayerIds).toEqual(['rhys'])
    })
})

describe('paying off a loan (rules-interpretations.md, Paying off)', () => {
    it('is offered after interest to a player with a loan and $6', () => {
        const { after } = buildNothing(building({ dana: { income: 7, loans: 1 } }))
        expect(after.machineState).toBe(MachineState.PayingOff)
        expect(after.activePlayerIds).toEqual(['dana'])
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 6, loans: 1 })
    })

    it('clears one loan for $6, then the turn passes', () => {
        const offered = buildNothing(building({ dana: { income: 7, loans: 1 } })).after
        const { after } = runAction(offered, { type: ActionType.PayOffLoan, playerId: 'dana' })
        expect(after.getPlayerState('dana')).toMatchObject({
            cash: 0,
            loans: 0,
            paidOffThisTurn: false
        })
        expect(after.turnPlayerId()).toBe('rhys')
    })

    it('may be declined, keeping the loans', () => {
        const offered = buildNothing(building({ dana: { income: 7, loans: 1 } })).after
        const { after } = runAction(offered, { type: ActionType.KeepLoans, playerId: 'dana' })
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 6, loans: 1 })
        expect(after.turnPlayerId()).toBe('rhys')
    })

    it('is skipped for a player with no loan, or with less than $6 after interest', () => {
        expect(buildNothing(building({ dana: { income: 20 } })).after.turnPlayerId()).toBe('rhys')
        const short = buildNothing(building({ dana: { income: 6, loans: 1 } })).after
        expect(short.getPlayerState('dana')).toMatchObject({ cash: 5, loans: 1 })
        expect(short.turnPlayerId()).toBe('rhys')
    })

    it('lets an insolvent player recover from 16 loans to 15', () => {
        const offered = buildNothing(building({ dana: { income: 31, loans: 16 } })).after
        expect(offered.machineState).toBe(MachineState.PayingOff)
        const { after, processed } = runAction(offered, {
            type: ActionType.PayOffLoan,
            playerId: 'dana'
        })
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 0, loans: 15 })
        expect(after.out).toEqual([])
        expect(endTurnOf(processed).removed).toBe(false)
    })
})

describe('the build limit (rules-interpretations.md, Build limit)', () => {
    it('moves up one after a turn that built', () => {
        const { after, processed } = buildIntoToledo(building(PAYS_CASH))
        expect(after.buildLimit).toBe(4)
        expect(after.builtThisTurn).toBe(false)
        expect(endTurnOf(processed)).toMatchObject({ buildLimit: 4, buildLimitRaised: true })
    })

    it('stays after a turn that built nothing', () => {
        const { after, processed } = buildNothing(building())
        expect(after.buildLimit).toBe(3)
        expect(endTurnOf(processed)).toMatchObject({ buildLimit: 3, buildLimitRaised: false })
    })

    it('stops at 8', () => {
        const { after } = buildIntoToledo(building(PAYS_CASH, { buildLimit: 8 }))
        expect(after.buildLimit).toBe(8)
    })
})

describe('removal (rules-interpretations.md, Removal)', () => {
    it('removes a player at 16 loans who cannot pay their interest: they pay what they have', () => {
        const { after, processed } = buildNothing(building({ dana: { income: 5, loans: 16 } }))
        expect(processed.find(isPayInterest)?.metadata).toEqual({
            round: 1,
            interest: 25,
            loansTaken: 0,
            paid: 5,
            unpaid: 20
        })
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 0, loans: 16 })
        expect(after.out).toEqual(['dana'])
        expect(endTurnOf(processed).removed).toBe(true)
    })

    it('keeps a player at 16 loans whose income of $26 pays the interest', () => {
        const { after } = buildNothing(building({ dana: { income: 26, loans: 16 } }))
        expect(after.out).toEqual([])
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 1, loans: 16 })
    })

    it('leaves a removed player’s track on the board and skips their turns thereafter', () => {
        const track = [{ hexId: BK.evora, playerId: 'dana', order: 1 }]
        let state = buildNothing(building({ dana: { income: 5, loans: 16 } }, { track })).after
        expect(state.track).toEqual(track)
        const turns: string[] = []
        for (let index = 0; index < 4; index++) {
            turns.push(state.turnPlayerId())
            state = passTurn(state)
        }
        expect(turns).toEqual(['rhys', 'ann', 'tovah', 'rhys'])
    })
})

describe('the end check (rules-interpretations.md, End of the game)', () => {
    it('ends the game at the end of a turn after which a player has no supply cube', () => {
        const track = cubesInFirstHexes('dana', 27)
        const { after, processed } = buildIntoToledo(building(PAYS_CASH, { track }))
        expect(after.supplyOf('dana')).toBe(0)
        expect(endTurnOf(processed).gameEnds).toBe(true)
        expect(after.machineState).toBe(MachineState.Ended)
        expect(after.activePlayerIds).toEqual([])
    })

    it('ends the game when an income marker takes the last supply cube (rules-interpretations.md, Cubes)', () => {
        const track = [
            ...cubesInFirstHexes('dana', 27),
            { hexId: BK.cordoba, playerId: 'dana', order: 28 }
        ]
        const state = stateWithPlayers(
            { dana: { lastAction: ActionSpace.Purchase, cash: 3, income: 18 } },
            { machineState: MachineState.Purchasing, track }
        )
        expect(state.supplyOf('dana')).toBe(1)
        const { after, processed } = runAction(state, {
            type: ActionType.PurchaseInterest,
            playerId: 'dana',
            cardId: 'card.cordoba'
        })
        expect(after.getPlayerState('dana')).toMatchObject({ income: 21, incomeMarkers: 2 })
        expect(after.supplyOf('dana')).toBe(0)
        expect(endTurnOf(processed).gameEnds).toBe(true)
        expect(after.machineState).toBe(MachineState.Ended)
    })

    it('goes on while every player has a supply cube', () => {
        expect(endTurnOf(buildNothing(building()).processed).gameEnds).toBe(false)
    })
})
