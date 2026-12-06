import { describe, expect, it } from 'vitest'
import { ActionSource, type GameAction } from '@tabletop/common'
import {
    ActionType,
    EndCondition,
    HexKind,
    MAP_HEXES,
    ProceedsTo,
    RailroadId,
    ShareAuctionKind,
    Tiebreak,
    type AwardShare,
    type BuildTrack,
    type ChooseRanch,
    type ChooseStock,
    type ChooseTrack,
    type DividendPayout,
    type EndGame,
    type EndTrack,
    type GoWest,
    type OpenTexasPacific,
    type PassBid,
    type PayGeneralDividends,
    type PlaceBid,
    type RanchIncome
} from '@tabletop/texas-pacific'
import { historyRounds, type HistoryRound } from './history.js'

const nameOf = (playerId: string) => playerId.charAt(0).toUpperCase() + playerId.slice(1)
const PLAIN = MAP_HEXES.filter((hex) => hex.kind === HexKind.Plain).map((hex) => hex.id)

let next = 0
function base(source: ActionSource) {
    next += 1
    return { id: `a${next}`, gameId: 'g', source, index: next }
}

function bid(playerId: string, amount: number, railroadId = RailroadId.GHH): PlaceBid {
    return {
        ...base(ActionSource.User),
        type: ActionType.PlaceBid,
        playerId,
        amount,
        metadata: { railroadId, withdrawnPlayerIds: [] }
    }
}

function pass(playerId: string, railroadId = RailroadId.GHH): PassBid {
    return {
        ...base(ActionSource.User),
        type: ActionType.PassBid,
        playerId,
        metadata: { railroadId }
    }
}

function award(
    buyerId: string,
    price: number,
    kind = ShareAuctionKind.Initial,
    railroadId = RailroadId.GHH
): AwardShare {
    return {
        ...base(ActionSource.System),
        type: ActionType.AwardShare,
        metadata: {
            sale: { railroadId, kind, buyerId, price, proceedsTo: ProceedsTo.Treasury }
        }
    }
}

function stock(playerId: string, railroadId: RailroadId, amount: number): ChooseStock {
    return {
        ...base(ActionSource.User),
        type: ActionType.ChooseStock,
        playerId,
        railroadId,
        amount,
        metadata: { marker: 1, minimum: amount, withdrawnPlayerIds: [] }
    }
}

function ranch(playerId: string, taken: number | undefined): ChooseRanch {
    return {
        ...base(ActionSource.User),
        type: ActionType.ChooseRanch,
        playerId,
        ...(taken === undefined ? {} : { hexId: 'ranch' }),
        metadata: { marker: 1, ranchesTaken: taken ?? 4 }
    }
}

function track(playerId: string, railroadId?: RailroadId): ChooseTrack {
    return {
        ...base(ActionSource.User),
        type: ActionType.ChooseTrack,
        playerId,
        ...(railroadId === undefined ? {} : { railroadId }),
        metadata: { marker: 1 }
    }
}

function build(
    playerId: string,
    railroadId: RailroadId,
    hexId: string,
    cost: number,
    incomeAfter: number
): BuildTrack {
    return {
        ...base(ActionSource.User),
        type: ActionType.BuildTrack,
        playerId,
        hexId,
        metadata: { railroadId, cost, incomeGain: 1, incomeAfter }
    }
}

function endTrack(playerId: string, railroadId: RailroadId, built: string[]): EndTrack {
    return {
        ...base(ActionSource.User),
        type: ActionType.EndTrack,
        playerId,
        metadata: { railroadId, built }
    }
}

function goWest(playerId: string, payouts: DividendPayout[]): GoWest {
    return {
        ...base(ActionSource.User),
        type: ActionType.GoWest,
        playerId,
        metadata: {
            railroadId: RailroadId.KATY,
            income: 12,
            perShare: 4,
            payouts,
            treasuryToBank: 0,
            cubesRemoved: 13,
            built: []
        }
    }
}

function opens(): OpenTexasPacific {
    return {
        ...base(ActionSource.System),
        type: ActionType.OpenTexasPacific,
        metadata: { income: 2, openerId: 'rhys', minimumBid: 2, withdrawnPlayerIds: [] }
    }
}

function dividends(
    round: number,
    payouts: DividendPayout[],
    ranchIncome: RanchIncome[] = []
): PayGeneralDividends {
    return {
        ...base(ActionSource.System),
        type: ActionType.PayGeneralDividends,
        metadata: {
            rates: [
                { railroadId: RailroadId.GHH, income: 10, perShare: 5 },
                { railroadId: RailroadId.KATY, income: 8, perShare: 4 }
            ],
            payouts,
            ranchIncome,
            markersBefore: { Stock: 3, Ranch: 4, Track: 2 },
            round
        }
    }
}

function endGame(winnerIds: string[]): EndGame {
    return {
        ...base(ActionSource.System),
        type: ActionType.EndGame,
        metadata: {
            endConditions: [EndCondition.RanchesTaken],
            winnerIds,
            decidedBy: Tiebreak.Cash
        }
    }
}

const payout = (playerId: string, railroadId: RailroadId, amount: number): DividendPayout => ({
    playerId,
    railroadId,
    shares: 1,
    amount
})

function texts(rounds: HistoryRound[]) {
    return rounds.map((round) => [round.round, round.lines.map((line) => line.text)])
}

function rounds(actions: GameAction[]) {
    return historyRounds(actions, nameOf)
}

describe('the history', () => {
    it('lists the initial auctions’ results in round 1, without the bids and passes', () => {
        const actions = [
            bid('dana', 7),
            bid('rhys', 8),
            pass('ann'),
            pass('tovah'),
            pass('dana'),
            award('rhys', 8)
        ]
        expect(texts(rounds(actions))).toEqual([[1, ['Rhys won GHH for $8 · initial auction']]])
    })

    it('ends a round with its General Dividends: per player, a share, then ranches', () => {
        const actions = [
            ranch('tovah', 5),
            dividends(
                1,
                [
                    payout('dana', RailroadId.GHH, 5),
                    payout('dana', RailroadId.KATY, 4),
                    payout('rhys', RailroadId.KATY, 4)
                ],
                [{ playerId: 'tovah', ranches: 2, amount: 2 }]
            ),
            ranch('dana', undefined)
        ]
        const shown = rounds(actions)
        expect(texts(shown)).toEqual([
            [
                1,
                [
                    'Tovah: Ranch · took the 5th',
                    'General Dividends: Dana +$9, Rhys +$4',
                    'A share: GHH $5 · KATY $4',
                    'Ranches: Tovah +$2'
                ]
            ],
            [2, ['Dana: Ranch · none taken']]
        ])
        expect(shown[0]?.lines.map((line) => line.kind)).toEqual([
            'plain',
            'event',
            'event',
            'event'
        ])
    })

    it('leaves the ranches line out when no player holds a Ranch marker', () => {
        const shown = rounds([dividends(1, [payout('dana', RailroadId.GHH, 5)])])
        expect(texts(shown)).toEqual([
            [1, ['General Dividends: Dana +$5', 'A share: GHH $5 · KATY $4']]
        ])
    })

    it('numbers each round from its General Dividends, never by counting them', () => {
        const actions = [
            ranch('ann', 7),
            dividends(3, [payout('ann', RailroadId.MP, 5)]),
            ranch('dana', 8),
            dividends(4, [payout('ann', RailroadId.MP, 5)]),
            ranch('rhys', 9)
        ]
        expect(rounds(actions).map((round) => round.round)).toEqual([3, 4, 5])
    })

    it('sums a Track Decision in one line: the railroad, the builds and their cost, the cities, the income after', () => {
        const [first, second, third] = PLAIN
        const actions = [
            track('rhys', RailroadId.SP),
            build('rhys', RailroadId.SP, first ?? '', 2, 8),
            build('rhys', RailroadId.SP, 'austin', 2, 9),
            build('rhys', RailroadId.SP, 'sweetwater', 2, 10),
            endTrack('rhys', RailroadId.SP, [first ?? '', 'austin', 'sweetwater']),
            track('ann', RailroadId.MP),
            build('ann', RailroadId.MP, second ?? '', 2, 6),
            endTrack('ann', RailroadId.MP, [second ?? '']),
            track('dana', RailroadId.GHH),
            endTrack('dana', RailroadId.GHH, []),
            track('tovah'),
            track('rhys', RailroadId.SP),
            build('rhys', RailroadId.SP, third ?? '', 4, 11)
        ]
        expect(texts(rounds(actions))).toEqual([
            [
                1,
                [
                    'Rhys: Track · SP ×3 for $6 · Austin, Sweetwater · income $10',
                    'Ann: Track · MP ×1 for $2 · income $6',
                    'Dana: Track · GHH built nothing',
                    'Tovah: Track · none',
                    'Rhys: Track · SP ×1 for $4 · income $11'
                ]
            ]
        ])
    })

    it('follows a Track Decision ended by Go West with the payout to each holder', () => {
        const actions = [
            track('rhys', RailroadId.KATY),
            build('rhys', RailroadId.KATY, 'albuquerque', 2, 12),
            goWest('rhys', [payout('dana', RailroadId.KATY, 4), payout('rhys', RailroadId.KATY, 4)])
        ]
        const shown = rounds(actions)
        expect(texts(shown)).toEqual([
            [
                1,
                [
                    'Rhys: Track · KATY ×1 for $2 · Albuquerque · income $12',
                    'KATY went West, $4 a share: Dana +$4, Rhys +$4'
                ]
            ]
        ])
        expect(shown[0]?.lines.map((line) => line.kind)).toEqual(['plain', 'event'])
    })

    it('records the T&P opening and its auction’s result, a free certificate included', () => {
        const actions = [
            ranch('rhys', 6),
            opens(),
            pass('rhys', RailroadId.TP),
            pass('ann', RailroadId.TP),
            award('rhys', 0, ShareAuctionKind.Opening, RailroadId.TP)
        ]
        const shown = rounds(actions)
        expect(texts(shown)).toEqual([
            [
                1,
                [
                    'Rhys: Ranch · took the 6th',
                    'T&P opens in Dallas',
                    'Rhys took T&P free · opening auction'
                ]
            ]
        ])
        expect(shown[0]?.lines.map((line) => line.kind)).toEqual(['plain', 'event', 'plain'])
    })

    it('records a Stock Decision by its auction’s result alone', () => {
        const actions = [
            stock('ann', RailroadId.SP, 6),
            pass('dana', RailroadId.SP),
            award('ann', 6, ShareAuctionKind.Stock, RailroadId.SP)
        ]
        expect(texts(rounds(actions))).toEqual([[1, ['Ann won SP for $6 · Stock']]])
    })

    it('ends the last round with the game over line, after its General Dividends', () => {
        const actions = [
            ranch('dana', 15),
            dividends(5, [payout('dana', RailroadId.GHH, 5)]),
            endGame(['dana'])
        ]
        const shown = rounds(actions)
        expect(shown.map((round) => round.round)).toEqual([5])
        expect(shown[0]?.lines.at(-1)).toMatchObject({
            text: 'Game over after round 5: Dana wins',
            kind: 'end'
        })
    })

    it('is empty before the first action', () => {
        expect(rounds([])).toEqual([])
    })
})
