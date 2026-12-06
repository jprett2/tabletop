import { describe, expect, it } from 'vitest'
import { GameResult, createCallGameAction, type CallBallot } from '@tabletop/common'
import {
    ActionType,
    DALLAS,
    Decision,
    RailroadId,
    roundsPlayed,
    type HydratedTexasPacificGameState
} from '@tabletop/texas-pacific'
import {
    act,
    edited,
    holdings,
    hydrated,
    openedTable,
    played,
    seatId,
    startTable,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import { endTitle, endView, tiebreakLine } from './gameEnd.js'

const dana = seatId('Dana')
const rhys = seatId('Rhys')
const ann = seatId('Ann')
const tovah = seatId('Tovah')
const nameOf = (playerId: string) => playerId.charAt(0).toUpperCase() + playerId.slice(1)

type Finish = {
    cash: Record<string, number>
    change?: (state: HydratedTexasPacificGameState) => void
}

// The turn player takes the Ranch Decision with no ranch, its marker joining Stock's in End, with
// only seven Ranch markers left on the map: General Dividends, then the end. Each seat's cash is
// set before, so that it ends at the cash given.
function finished({ cash, change = () => {} }: Finish): HydratedTexasPacificGameState {
    const before = (table: PlayedTable, start: Record<string, number>) =>
        edited(table, (state) => {
            state.ranchesOnMap = state.ranchesOnMap.slice(0, 7)
            state.railroad(RailroadId.TP).track = [DALLAS]
            state.decisions[Decision.Stock] = 3
            state.decisions[Decision.Ranch] = 3
            for (const player of state.players) player.cash = start[player.playerId] ?? 0
            change(state)
        })
    const end = (table: PlayedTable) => hydrated(act(table, { type: ActionType.ChooseRanch }))
    const opened = openedTable()
    const trial = end(before(opened, cash))
    const start = Object.fromEntries(
        trial.players.map((player) => [
            player.playerId,
            2 * (cash[player.playerId] ?? 0) - player.cash
        ])
    )
    const state = end(before(opened, start))
    expect(state.result).toBeDefined()
    return state
}

describe('the end panel', () => {
    it('ranks every player by cash, the winner first, and names the round the game ended after', () => {
        const state = finished({ cash: { [dana]: 92, [rhys]: 53, [ann]: 55, [tovah]: 68 } })
        const view = endView(state)
        expect(view.ranked.map((rank) => [rank.playerId, rank.cash, rank.place])).toEqual([
            [dana, 92, 1],
            [tovah, 68, 2],
            [ann, 55, 3],
            [rhys, 53, 4]
        ])
        expect(view.ranked.map((rank) => rank.winner)).toEqual([true, false, false, false])
        expect(view.round).toBe(roundsPlayed(state.rounds))
        expect(view.winnerIds).toEqual(state.winningPlayerIds)
        expect(endTitle(view, nameOf)).toBe('Dana wins')
        expect(tiebreakLine(view)).toBeUndefined()
    })

    it('settles a tie on cash by fewer certificates, in one line', () => {
        const state = finished({
            cash: { [dana]: 71, [rhys]: 40, [ann]: 71, [tovah]: 30 },
            change: (state) => {
                state.railroad(RailroadId.KATY).shares = holdings(dana, rhys)
            }
        })
        const view = endView(state)
        expect(view.ranked.slice(0, 2).map((rank) => [rank.playerId, rank.place])).toEqual([
            [ann, 1],
            [dana, 2]
        ])
        expect(endTitle(view, nameOf)).toBe('Ann wins')
        expect(tiebreakLine(view)).toBe('Tied at $71: fewer shares')
    })

    it('settles a tie on cash and certificates by more Ranch markers', () => {
        const state = finished({
            cash: { [dana]: 60, [rhys]: 60, [ann]: 20, [tovah]: 20 },
            change: (state) => {
                state.getPlayerState(rhys).ranches = 2
            }
        })
        const view = endView(state)
        expect(endTitle(view, nameOf)).toBe('Rhys wins')
        expect(tiebreakLine(view)).toBe('Tied at $60: more ranches')
    })

    it('names every winner of a shared win, ranks them together and says what stayed tied', () => {
        const state = finished({
            cash: { [dana]: 50, [rhys]: 64, [ann]: 64, [tovah]: 64 },
            change: (state) => {
                state.railroad(RailroadId.GHH).shares = holdings(rhys)
                state.railroad(RailroadId.KATY).shares = holdings(ann)
                state.railroad(RailroadId.MP).shares = holdings(tovah)
                state.railroad(RailroadId.SP).shares = holdings(dana)
            }
        })
        expect(state.result).toBe(GameResult.Draw)
        const view = endView(state)
        // Players tied all the way keep their seat order.
        const tied = state.players
            .map((player) => player.playerId)
            .filter((playerId) => playerId !== dana)
        expect(view.ranked.map((rank) => [rank.playerId, rank.place, rank.winner])).toEqual([
            ...tied.map((playerId) => [playerId, 1, true]),
            [dana, 4, false]
        ])
        expect(endTitle(view, nameOf)).toBe(
            `${nameOf(tied[0] ?? '')}, ${nameOf(tied[1] ?? '')} and ${nameOf(tied[2] ?? '')} share the win`
        )
        expect(tiebreakLine(view)).toBe('Tied at $64: same shares and ranches')
    })

    it('names two winners with “and”', () => {
        const state = finished({
            cash: { [dana]: 40, [rhys]: 64, [ann]: 64, [tovah]: 30 },
            change: (state) => {
                state.railroad(RailroadId.GHH).shares = holdings(rhys)
                state.railroad(RailroadId.KATY).shares = holdings(ann)
                state.railroad(RailroadId.MP).shares = holdings(dana)
            }
        })
        const [first, second] = endView(state).winnerIds
        expect([first, second].toSorted()).toEqual([ann, rhys])
        expect(endTitle(endView(state), nameOf)).toBe(
            `${nameOf(first ?? '')} and ${nameOf(second ?? '')} share the win`
        )
    })
})

// The platform ends a called game with the result and winners of the call, whatever the cash.
function called(table: PlayedTable, ballot: CallBallot): HydratedTexasPacificGameState {
    return hydrated(
        played(
            table,
            createCallGameAction({ gameId: table.game.id, ballot, players: table.game.players })
        )
    )
}

describe('the end panel of a called game', () => {
    it('names no winner when the game was called with none, though one seat leads on cash', () => {
        const table = edited(openedTable(), (state) => {
            for (const player of state.players) player.cash = player.playerId === dana ? 90 : 20
        })
        const state = called(table, {
            initiatorPlayerId: rhys,
            approvingPlayerIds: [dana, rhys, ann, tovah],
            decliningPlayerIds: []
        })
        expect(state.result).toBe(GameResult.Abandoned)
        const view = endView(state)
        expect(view.winnerIds).toEqual([])
        expect(view.ranked.filter((rank) => rank.winner)).toEqual([])
    })

    it('names the seat conceded to, though the conceding seat leads on cash', () => {
        const table = edited(startTable(2), (state) => {
            for (const player of state.players) player.cash = player.playerId === dana ? 50 : 20
        })
        const state = called(table, {
            initiatorPlayerId: dana,
            declaredWinnerId: rhys,
            approvingPlayerIds: [dana],
            decliningPlayerIds: []
        })
        expect(state.result).toBe(GameResult.Win)
        const view = endView(state)
        expect(view.winnerIds).toEqual([rhys])
        expect(view.ranked.map((rank) => [rank.playerId, rank.winner])).toEqual([
            [dana, false],
            [rhys, true]
        ])
    })
})
