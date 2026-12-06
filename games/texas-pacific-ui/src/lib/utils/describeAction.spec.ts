import { describe, expect, it } from 'vitest'
import {
    ActionSource,
    CALL_GAME_ACTION_TYPE,
    GameCallKind,
    type CallGameAction,
    type GameAction
} from '@tabletop/common'
import {
    ActionType,
    ALBUQUERQUE,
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
    type CompleteTrack,
    type EndGame,
    type EndTrack,
    type GoWest,
    type OpenTexasPacific,
    type PassBid,
    type PayGeneralDividends,
    type PlaceBid
} from '@tabletop/texas-pacific'
import { describeAction, ordinal } from './describeAction.js'

const nameOf = (playerId: string) => playerId.charAt(0).toUpperCase() + playerId.slice(1)

const PLAIN = MAP_HEXES.find((hex) => hex.kind === HexKind.Plain)?.id ?? ''

const user = { id: 'a', gameId: 'g', source: ActionSource.User } as const
const system = { id: 'a', gameId: 'g', source: ActionSource.System } as const

function described(action: GameAction): string | undefined {
    return describeAction(action, nameOf)
}

describe('an action described in one short line', () => {
    it('PlaceBid: who bid what for which railroad', () => {
        const bid: PlaceBid = {
            ...user,
            type: ActionType.PlaceBid,
            playerId: 'rhys',
            amount: 8,
            metadata: { railroadId: RailroadId.GHH, withdrawnPlayerIds: [] }
        }
        expect(described(bid)).toBe('Rhys bid $8 for GHH')
    })

    it('PassBid: who passed on which railroad', () => {
        const pass: PassBid = {
            ...user,
            type: ActionType.PassBid,
            playerId: 'ann',
            metadata: { railroadId: RailroadId.TP }
        }
        expect(described(pass)).toBe('Ann passed on T&P')
    })

    it('AwardShare: who won the certificate, for what, in which auction', () => {
        const award = (
            kind: ShareAuctionKind,
            price: number,
            railroadId = RailroadId.GHH
        ): AwardShare => ({
            ...system,
            type: ActionType.AwardShare,
            metadata: {
                sale: {
                    railroadId,
                    kind,
                    buyerId: 'dana',
                    price,
                    proceedsTo: ProceedsTo.Treasury
                }
            }
        })
        expect(described(award(ShareAuctionKind.Initial, 9))).toBe(
            'Dana won GHH for $9 · initial auction'
        )
        expect(described(award(ShareAuctionKind.Stock, 6, RailroadId.SP))).toBe(
            'Dana won SP for $6 · Stock'
        )
        expect(described(award(ShareAuctionKind.Opening, 7, RailroadId.TP))).toBe(
            'Dana won T&P for $7 · opening auction'
        )
        expect(described(award(ShareAuctionKind.Opening, 0, RailroadId.TP))).toBe(
            'Dana took T&P free · opening auction'
        )
    })

    it('ChooseStock: the railroad offered and the opening bid', () => {
        const stock: ChooseStock = {
            ...user,
            type: ActionType.ChooseStock,
            playerId: 'ann',
            railroadId: RailroadId.SP,
            amount: 6
        }
        expect(described(stock)).toBe('Ann: Stock · SP · bid $6')
    })

    it('ChooseRanch: the ranch taken, counted, or none', () => {
        const took: ChooseRanch = {
            ...user,
            type: ActionType.ChooseRanch,
            playerId: 'tovah',
            hexId: 'ranch',
            metadata: { marker: 1, ranchesTaken: 5 }
        }
        const none: ChooseRanch = {
            ...user,
            type: ActionType.ChooseRanch,
            playerId: 'dana',
            metadata: { marker: 1, ranchesTaken: 4 }
        }
        expect(described(took)).toBe('Tovah: Ranch · took the 5th')
        expect(described(none)).toBe('Dana: Ranch · none taken')
    })

    it('ChooseTrack: the railroad to build, or none', () => {
        const track: ChooseTrack = {
            ...user,
            type: ActionType.ChooseTrack,
            playerId: 'rhys',
            railroadId: RailroadId.SP,
            metadata: { marker: 2 }
        }
        const none: ChooseTrack = {
            ...user,
            type: ActionType.ChooseTrack,
            playerId: 'rhys',
            metadata: { marker: 2 }
        }
        expect(described(track)).toBe('Rhys: Track · SP')
        expect(described(none)).toBe('Rhys: Track · none')
    })

    it('BuildTrack: the railroad, the city if any, the cost and the income after', () => {
        const build = (hexId: string): BuildTrack => ({
            ...user,
            type: ActionType.BuildTrack,
            playerId: 'rhys',
            hexId,
            metadata: { railroadId: RailroadId.KATY, cost: 4, incomeGain: 3, incomeAfter: 12 }
        })
        expect(described(build(ALBUQUERQUE))).toBe('KATY built Albuquerque for $4 · income $12')
        expect(described(build(PLAIN))).toBe('KATY built for $4 · income $12')
    })

    it('GoWest: the railroad, its payout a share and each holder’s', () => {
        const west: GoWest = {
            ...user,
            type: ActionType.GoWest,
            playerId: 'rhys',
            metadata: {
                railroadId: RailroadId.KATY,
                income: 12,
                perShare: 4,
                payouts: [
                    { playerId: 'dana', railroadId: RailroadId.KATY, shares: 1, amount: 4 },
                    { playerId: 'rhys', railroadId: RailroadId.KATY, shares: 2, amount: 8 }
                ],
                treasuryToBank: 3,
                cubesRemoved: 13,
                built: []
            }
        }
        expect(described(west)).toBe('KATY went West, $4 a share: Dana +$4, Rhys +$8')
    })

    it('EndTrack and CompleteTrack: the railroad and how many were built', () => {
        const ended: EndTrack = {
            ...user,
            type: ActionType.EndTrack,
            playerId: 'rhys',
            metadata: { railroadId: RailroadId.SP, built: ['a', 'b'] }
        }
        const nothing: EndTrack = {
            ...user,
            type: ActionType.EndTrack,
            playerId: 'rhys',
            metadata: { railroadId: RailroadId.SP, built: [] }
        }
        const complete: CompleteTrack = {
            ...system,
            type: ActionType.CompleteTrack,
            metadata: { railroadId: RailroadId.MP, built: ['a', 'b', 'c'] }
        }
        expect(described(ended)).toBe('Rhys: End track · SP ×2')
        expect(described(nothing)).toBe('Rhys: End track · SP built nothing')
        expect(described(complete)).toBe('Track ended · MP ×3')
    })

    it('OpenTexasPacific: the T&P opens in Dallas', () => {
        const open: OpenTexasPacific = {
            ...system,
            type: ActionType.OpenTexasPacific,
            metadata: { income: 2, openerId: 'rhys', minimumBid: 2, withdrawnPlayerIds: [] }
        }
        expect(described(open)).toBe('T&P opens in Dallas')
    })

    it('PayGeneralDividends: what each player’s certificates paid', () => {
        const dividends: PayGeneralDividends = {
            ...system,
            type: ActionType.PayGeneralDividends,
            metadata: {
                rates: [{ railroadId: RailroadId.GHH, income: 10, perShare: 5 }],
                payouts: [
                    { playerId: 'dana', railroadId: RailroadId.GHH, shares: 1, amount: 5 },
                    { playerId: 'dana', railroadId: RailroadId.SP, shares: 2, amount: 8 },
                    { playerId: 'rhys', railroadId: RailroadId.GHH, shares: 1, amount: 5 }
                ],
                ranchIncome: [],
                markersBefore: { Stock: 3, Ranch: 4, Track: 2 },
                round: 3
            }
        }
        expect(described(dividends)).toBe('General Dividends: Dana +$13, Rhys +$5')
    })

    it('EndGame: who won, or who shared the win', () => {
        const end = (winnerIds: string[]): EndGame => ({
            ...system,
            type: ActionType.EndGame,
            metadata: {
                endConditions: [EndCondition.RanchesTaken],
                winnerIds,
                decidedBy: winnerIds.length > 1 ? Tiebreak.Shared : Tiebreak.Cash
            }
        })
        expect(described(end(['dana']))).toBe('Game over: Dana wins')
        expect(described(end(['ann', 'imre']))).toBe('Game over: Ann and Imre share the win')
    })

    it('a game called by its players', () => {
        const called: CallGameAction = {
            ...system,
            type: CALL_GAME_ACTION_TYPE,
            call: { kind: GameCallKind.Stalled }
        }
        expect(described(called)).toBe('Game called')
    })

    it('describes every action type the title has', () => {
        expect(Object.values(ActionType).toSorted()).toEqual(
            [
                ActionType.PlaceBid,
                ActionType.PassBid,
                ActionType.AwardShare,
                ActionType.ChooseStock,
                ActionType.ChooseRanch,
                ActionType.ChooseTrack,
                ActionType.BuildTrack,
                ActionType.GoWest,
                ActionType.EndTrack,
                ActionType.CompleteTrack,
                ActionType.OpenTexasPacific,
                ActionType.PayGeneralDividends,
                ActionType.EndGame
            ].toSorted()
        )
    })
})

describe('an ordinal', () => {
    it('reads 1st, 2nd, 3rd, 4th, the teens with th, then 21st and 22nd', () => {
        expect([1, 2, 3, 4, 11, 12, 13, 15, 21, 22].map(ordinal)).toEqual([
            '1st',
            '2nd',
            '3rd',
            '4th',
            '11th',
            '12th',
            '13th',
            '15th',
            '21st',
            '22nd'
        ])
    })
})
