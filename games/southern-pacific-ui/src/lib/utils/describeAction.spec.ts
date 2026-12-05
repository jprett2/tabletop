import { describe, expect, it } from 'vitest'
import { ActionSource, type GameAction } from '@tabletop/common'
import {
    ActionType,
    AuctionKind,
    OperationStep,
    RailroadId,
    SaleParty
} from '@tabletop/southern-pacific'
import { LineStyle, describeAction, type DescribedLine } from './describeAction.js'

const name = (playerId: string) => playerId.charAt(0).toUpperCase() + playerId.slice(1)

function action(type: ActionType, fields: Record<string, unknown>): GameAction {
    return { id: `${type}-1`, gameId: 'g', source: ActionSource.User, type, ...fields }
}

function plain(text: string): DescribedLine {
    return { text, style: LineStyle.Plain }
}

function bargain(text: string): DescribedLine {
    return { text, style: LineStyle.Bargain }
}

function shaded(text: string): DescribedLine {
    return { text, style: LineStyle.Shaded }
}

const TP_INCOMES = [
    { railroadId: RailroadId.SP, before: 6, after: 6 },
    { railroadId: RailroadId.TP, before: 9, after: 11 },
    { railroadId: RailroadId.MKT, before: 15, after: 14 }
]

const SALE_TERMS = {
    buyerRailroadId: RailroadId.MP,
    sellerRailroadId: RailroadId.SP,
    linkId: 'beaumont~lake-charles',
    price: 7
}

const SALE_INCOMES = [
    { railroadId: RailroadId.SP, before: 16, after: 13 },
    { railroadId: RailroadId.MP, before: 12, after: 14 },
    { railroadId: RailroadId.GHH, before: 10, after: 9 },
    { railroadId: RailroadId.TP, before: 11, after: 11 }
]

type Case = { title: string; action: GameAction; lines: DescribedLine[]; counteredBy?: SaleParty }

// One case per action type, each as the history reads it; the record must name every type.
const CASES: Record<ActionType, Case[]> = {
    [ActionType.PlaceBid]: [
        {
            title: 'a bid',
            action: action(ActionType.PlaceBid, { playerId: 'ann', amount: 7 }),
            lines: [plain('Ann bid $7')]
        }
    ],
    [ActionType.PassBid]: [
        {
            title: 'a pass',
            action: action(ActionType.PassBid, { playerId: 'rhys' }),
            lines: [plain('Rhys passed')]
        }
    ],
    [ActionType.AwardShare]: [
        {
            title: 'a President’s share won in an initial auction',
            action: action(ActionType.AwardShare, {
                metadata: {
                    sale: {
                        railroadId: RailroadId.SP,
                        kind: AuctionKind.InitialAuction,
                        buyerId: 'rhys',
                        price: 11,
                        becamePresident: true
                    },
                    round: 0
                }
            }),
            lines: [plain('Rhys bought the SP President’s share for $11')]
        },
        {
            title: 'an Offer Stock share that makes its buyer President, the change shaded',
            action: action(ActionType.AwardShare, {
                metadata: {
                    sale: {
                        railroadId: RailroadId.TP,
                        kind: AuctionKind.OfferStock,
                        buyerId: 'tovah',
                        price: 3,
                        becamePresident: true,
                        formerPresidentId: 'dana'
                    },
                    round: 2
                }
            }),
            lines: [
                plain('Tovah bought a T&P share for $3'),
                shaded('Tovah is now President of T&P')
            ]
        },
        {
            title: 'a Bull Market share, with "an" before initials read with a vowel',
            action: action(ActionType.AwardShare, {
                metadata: {
                    sale: {
                        railroadId: RailroadId.SLSF,
                        kind: AuctionKind.BullMarket,
                        buyerId: 'dana',
                        price: 7,
                        becamePresident: false
                    },
                    round: 1
                }
            }),
            lines: [plain('Dana bought an SLSF share for $7')]
        }
    ],
    [ActionType.BuildTrack]: [
        {
            title: 'a free first link, with the income it changed',
            action: action(ActionType.BuildTrack, {
                playerId: 'rhys',
                railroadId: RailroadId.SP,
                linkId: 'beaumont~houston',
                metadata: {
                    cost: 0,
                    incomes: [
                        { railroadId: RailroadId.SP, before: 3, after: 6 },
                        { railroadId: RailroadId.TP, before: 6, after: 6 }
                    ],
                    round: 0
                }
            }),
            lines: [plain('SP built Beaumont–Houston (free) · SP $3 → $6')]
        },
        {
            title: 'a built link, with every income it changed',
            action: action(ActionType.BuildTrack, {
                playerId: 'tovah',
                railroadId: RailroadId.TP,
                linkId: 'dallas~tyler',
                metadata: { cost: 5, incomes: TP_INCOMES, round: 2 }
            }),
            lines: [plain('T&P built Dallas–Tyler for $5 · T&P $9 → $11, MKT $15 → $14')]
        }
    ],
    [ActionType.OfferStock]: [
        {
            title: 'a share offered in Offer Stock',
            action: action(ActionType.OfferStock, {
                playerId: 'dana',
                railroadId: RailroadId.TP,
                metadata: { round: 2 }
            }),
            lines: [plain('Dana offered a T&P share')]
        }
    ],
    [ActionType.SkipStep]: [
        {
            title: 'Offer Stock skipped',
            action: action(ActionType.SkipStep, {
                playerId: 'dana',
                railroadId: RailroadId.TP,
                metadata: { step: OperationStep.OfferStock, round: 2 }
            }),
            lines: [plain('T&P offered no share')]
        },
        {
            title: 'Pay Dividends skipped',
            action: action(ActionType.SkipStep, {
                playerId: 'dana',
                railroadId: RailroadId.TP,
                metadata: { step: OperationStep.PayDividends, round: 2 }
            }),
            lines: [plain('T&P paid no dividend')]
        }
    ],
    [ActionType.FinishTrack]: [
        {
            title: 'building finished',
            action: action(ActionType.FinishTrack, {
                playerId: 'tovah',
                railroadId: RailroadId.TP,
                metadata: { round: 2 }
            }),
            lines: [plain('T&P finished building')]
        }
    ],
    [ActionType.OfferPurchase]: [
        {
            title: 'an offer for another railroad’s link, in italics',
            action: action(ActionType.OfferPurchase, {
                playerId: 'ann',
                railroadId: RailroadId.MP,
                linkId: 'beaumont~lake-charles',
                price: 4,
                metadata: { terms: { ...SALE_TERMS, price: 4 }, round: 2 }
            }),
            lines: [bargain('MP offered $4 for Beaumont–Lake Charles')]
        },
        {
            title: 'a purchase made at once from a railroad with the same President',
            action: action(ActionType.OfferPurchase, {
                playerId: 'ann',
                railroadId: RailroadId.MP,
                linkId: 'beaumont~lake-charles',
                price: 7,
                metadata: { terms: SALE_TERMS, incomes: SALE_INCOMES, round: 2 }
            }),
            lines: [
                plain(
                    'MP bought Beaumont–Lake Charles from SP for $7 · SP $16 → $13, MP $12 → $14, GH&H $10 → $9'
                )
            ]
        }
    ],
    [ActionType.CounterOffer]: [
        {
            title: 'the seller’s counter, in italics',
            action: action(ActionType.CounterOffer, {
                playerId: 'rhys',
                price: 9,
                metadata: { terms: { ...SALE_TERMS, price: 9 }, round: 2 }
            }),
            counteredBy: SaleParty.Seller,
            lines: [bargain('SP countered at $9')]
        },
        {
            title: 'the buyer’s counter back',
            action: action(ActionType.CounterOffer, {
                playerId: 'ann',
                price: 7,
                metadata: { terms: SALE_TERMS, round: 2 }
            }),
            counteredBy: SaleParty.Buyer,
            lines: [bargain('MP countered at $7')]
        }
    ],
    [ActionType.AcceptOffer]: [
        {
            title: 'an accepted offer, with the incomes it changed',
            action: action(ActionType.AcceptOffer, {
                playerId: 'rhys',
                metadata: { terms: SALE_TERMS, incomes: SALE_INCOMES, round: 2 }
            }),
            lines: [
                plain(
                    'MP bought Beaumont–Lake Charles from SP for $7 · SP $16 → $13, MP $12 → $14, GH&H $10 → $9'
                )
            ]
        }
    ],
    [ActionType.DeclineOffer]: [
        {
            title: 'a declined offer',
            action: action(ActionType.DeclineOffer, {
                playerId: 'rhys',
                metadata: { terms: SALE_TERMS, round: 2 }
            }),
            lines: [bargain('SP declined')]
        }
    ],
    [ActionType.WithdrawOffer]: [
        {
            title: 'a withdrawn offer',
            action: action(ActionType.WithdrawOffer, {
                playerId: 'ann',
                metadata: { terms: SALE_TERMS, round: 2 }
            }),
            lines: [bargain('MP withdrew')]
        }
    ],
    [ActionType.PayDividends]: [
        {
            title: 'dividends, with each holder paid in seat order',
            action: action(ActionType.PayDividends, {
                playerId: 'tovah',
                railroadId: RailroadId.MKT,
                perShare: 4,
                metadata: {
                    income: 23,
                    payouts: [
                        { playerId: 'dana', amount: 4 },
                        { playerId: 'rhys', amount: 0 },
                        { playerId: 'ann', amount: 8 },
                        { playerId: 'tovah', amount: 8 }
                    ],
                    round: 2
                }
            }),
            lines: [plain('MKT income $23 · $4 a share: Dana $4, Ann $8, Tovah $8')]
        },
        {
            title: 'no dividend paid from the income',
            action: action(ActionType.PayDividends, {
                playerId: 'tovah',
                railroadId: RailroadId.MKT,
                perShare: 0,
                metadata: { income: 23, payouts: [], round: 2 }
            }),
            lines: [plain('MKT income $23 · no dividend')]
        }
    ],
    [ActionType.AwardBullMarketCard]: [
        {
            title: 'the Bull Market card taken, with the holder’s cash, shaded',
            action: action(ActionType.AwardBullMarketCard, {
                source: ActionSource.System,
                metadata: { holderId: 'rhys', holderCash: 14, poorestPlayerIds: ['rhys'], round: 2 }
            }),
            lines: [shaded('Rhys takes the Bull Market card ($14)')]
        }
    ],
    [ActionType.OfferBullShare]: [
        {
            title: 'a Bull Market share offered',
            action: action(ActionType.OfferBullShare, {
                playerId: 'rhys',
                railroadId: RailroadId.SLSF,
                metadata: { withdrawnPlayerIds: [], round: 2 }
            }),
            lines: [plain('Rhys offered an SLSF share')]
        }
    ],
    [ActionType.PassOffer]: [
        {
            title: 'a Bull Market offer passed',
            action: action(ActionType.PassOffer, { playerId: 'ann', metadata: { round: 2 } }),
            lines: [plain('Ann offered no share')]
        }
    ],
    [ActionType.NoSale]: [
        {
            title: 'a Bull Market share nobody bid on',
            action: action(ActionType.NoSale, {
                source: ActionSource.System,
                metadata: { railroadId: RailroadId.SLSF, offererId: 'rhys', round: 2 }
            }),
            lines: [plain('No bid: the SLSF share stays unsold')]
        }
    ],
    [ActionType.EndRound]: [
        {
            title: 'the end of a round',
            action: action(ActionType.EndRound, {
                source: ActionSource.System,
                metadata: {
                    round: 2,
                    railroadsOutOfCubes: [],
                    allSharesHeld: false,
                    gameEnds: false
                }
            }),
            lines: [plain('Round 2 ends')]
        }
    ],
    [ActionType.EndGame]: [
        {
            title: 'the end of the game',
            action: action(ActionType.EndGame, {
                source: ActionSource.System,
                metadata: {
                    round: 5,
                    cash: [
                        { playerId: 'dana', cash: 71 },
                        { playerId: 'rhys', cash: 97 }
                    ],
                    tiedPlayerIds: ['rhys'],
                    bullMarketHolderId: 'ann',
                    winnerId: 'rhys'
                }
            }),
            lines: [plain('Game over after round 5')]
        },
        {
            title: 'the end of the game on a tie, the tiebreak in one line',
            action: action(ActionType.EndGame, {
                source: ActionSource.System,
                metadata: {
                    round: 5,
                    cash: [
                        { playerId: 'dana', cash: 83 },
                        { playerId: 'imre', cash: 83 }
                    ],
                    tiedPlayerIds: ['dana', 'imre'],
                    bullMarketHolderId: 'imre',
                    winnerId: 'imre'
                }
            }),
            lines: [
                plain('Game over after round 5'),
                plain('Imre wins the tie on $83 · Bull Market card')
            ]
        },
        {
            title: 'the end of the game on a tie the card’s holder is not in, the card not given to the winner',
            action: action(ActionType.EndGame, {
                source: ActionSource.System,
                metadata: {
                    round: 5,
                    cash: [
                        { playerId: 'dana', cash: 83 },
                        { playerId: 'ann', cash: 60 },
                        { playerId: 'imre', cash: 83 }
                    ],
                    tiedPlayerIds: ['dana', 'imre'],
                    bullMarketHolderId: 'ann',
                    winnerId: 'imre'
                }
            }),
            lines: [
                plain('Game over after round 5'),
                plain('Imre wins the tie on $83 · nearest the Bull Market card')
            ]
        }
    ]
}

describe('action descriptions', () => {
    it('has a case for every action type', () => {
        expect(Object.keys(CASES).toSorted()).toEqual(Object.values(ActionType).toSorted())
        expect(Object.values(CASES).every((cases) => cases.length > 0)).toBe(true)
    })

    for (const [type, cases] of Object.entries(CASES)) {
        for (const { title, action: described, lines, counteredBy } of cases) {
            it(`describes ${title} (${type})`, () => {
                expect(describeAction(described, { name, counteredBy })).toEqual(lines)
            })
        }
    }

    it('describes nothing for an action it does not know', () => {
        expect(describeAction(action(ActionType.PlaceBid, { type: 'Unknown' }), { name })).toEqual(
            []
        )
    })
})
