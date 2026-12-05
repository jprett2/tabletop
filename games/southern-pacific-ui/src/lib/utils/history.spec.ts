import { describe, expect, it } from 'vitest'
import { ActionSource, type GameAction } from '@tabletop/common'
import { ActionType, AuctionKind, MachineState, RailroadId } from '@tabletop/southern-pacific'
import { EVEN, tableWhere } from '$lib/testing/scriptedSeats.js'
import { LineStyle } from './describeAction.js'
import { historyRounds, roundHeading, roundSummary, viewedStep } from './history.js'

const name = (playerId: string) => playerId.charAt(0).toUpperCase() + playerId.slice(1)

let count = 0
function action(type: ActionType, fields: Record<string, unknown>): GameAction {
    count += 1
    return { id: `a${count}`, gameId: 'g', source: ActionSource.User, type, ...fields }
}

const TERMS = {
    buyerRailroadId: RailroadId.MP,
    sellerRailroadId: RailroadId.SP,
    linkId: 'beaumont~lake-charles',
    price: 4
}

function award(round: number, kind: AuctionKind, buyerId: string, railroadId: RailroadId) {
    return action(ActionType.AwardShare, {
        source: ActionSource.System,
        metadata: {
            sale: { railroadId, kind, buyerId, price: 5, becamePresident: false },
            round
        }
    })
}

function build(round: number, linkId: string) {
    return action(ActionType.BuildTrack, {
        playerId: 'dana',
        railroadId: RailroadId.TP,
        linkId,
        metadata: { cost: round === 0 ? 0 : 5, incomes: [], round }
    })
}

const texts = (lines: readonly { text: string }[]) => lines.map((line) => line.text)

describe('the history', () => {
    it('groups lines by the round each action records, newest round first, the setup last with the draw first', () => {
        const actions = [
            action(ActionType.PlaceBid, { playerId: 'dana', amount: 3, metadata: { round: 0 } }),
            action(ActionType.PassBid, { playerId: 'rhys', metadata: { round: 0 } }),
            award(0, AuctionKind.InitialAuction, 'dana', RailroadId.TP),
            build(0, 'marshall~tyler'),
            build(1, 'dallas~tyler'),
            action(ActionType.FinishTrack, {
                playerId: 'dana',
                railroadId: RailroadId.TP,
                metadata: { round: 1 }
            }),
            build(3, 'dallas~fort-worth')
        ]
        const rounds = historyRounds(actions, { name, startPlayerId: 'tovah' })
        expect(rounds.map((round) => round.round)).toEqual([3, 1, 0])
        expect(texts(rounds[2].lines)).toEqual([
            'Tovah drawn to open the first auction',
            'Dana bought the T&P President’s share for $5',
            'T&P built Marshall–Tyler (free)'
        ])
        expect(texts(rounds[1].lines)).toEqual(['T&P built Dallas–Tyler for $5'])
        expect(rounds.map(roundSummary)).toEqual([
            '1 link built · 0 shares sold',
            '1 link built · 0 shares sold',
            '1 link built · 1 share sold'
        ])
        expect(rounds.map((round) => roundHeading(round.round))).toEqual([
            'ROUND 3',
            'ROUND 1',
            'SETUP'
        ])
    })

    it('puts the Bull Market under its own heading from the card on, keeping its bids and passes but not an open auction’s', () => {
        const actions = [
            action(ActionType.OfferStock, {
                playerId: 'dana',
                railroadId: RailroadId.TP,
                metadata: { round: 2 }
            }),
            action(ActionType.PlaceBid, { playerId: 'dana', amount: 2, metadata: { round: 2 } }),
            action(ActionType.PassBid, { playerId: 'rhys', metadata: { round: 2 } }),
            award(2, AuctionKind.OfferStock, 'dana', RailroadId.TP),
            action(ActionType.AwardBullMarketCard, {
                source: ActionSource.System,
                metadata: { holderId: 'rhys', holderCash: 14, poorestPlayerIds: ['rhys'], round: 2 }
            }),
            action(ActionType.OfferBullShare, {
                playerId: 'rhys',
                railroadId: RailroadId.SLSF,
                metadata: { withdrawnPlayerIds: [], round: 2 }
            }),
            action(ActionType.PlaceBid, { playerId: 'ann', amount: 7, metadata: { round: 2 } }),
            action(ActionType.PassBid, { playerId: 'tovah', metadata: { round: 2 } }),
            award(2, AuctionKind.BullMarket, 'ann', RailroadId.SLSF),
            action(ActionType.PassOffer, { playerId: 'ann', metadata: { round: 2 } }),
            action(ActionType.EndRound, {
                source: ActionSource.System,
                metadata: {
                    round: 2,
                    railroadsOutOfCubes: [],
                    allSharesHeld: false,
                    gameEnds: false
                }
            })
        ]
        const [round] = historyRounds(actions, { name, startPlayerId: undefined })
        expect(texts(round.lines)).toEqual([
            'Dana offered a T&P share',
            'Dana bought a T&P share for $5'
        ])
        expect(texts(round.bullMarket)).toEqual([
            'Rhys takes the Bull Market card ($14)',
            'Rhys offered an SLSF share',
            'Ann bid $7',
            'Tovah passed',
            'Ann bought an SLSF share for $5',
            'Ann offered no share'
        ])
        expect(round.bullMarket[0].style).toBe(LineStyle.Shaded)
        expect(round.sharesSold).toBe(2)
    })

    it('names the side of each counter, the seller first, then alternating', () => {
        const actions = [
            action(ActionType.OfferPurchase, {
                playerId: 'ann',
                railroadId: RailroadId.MP,
                linkId: TERMS.linkId,
                price: 4,
                metadata: { terms: TERMS, round: 2 }
            }),
            action(ActionType.CounterOffer, {
                playerId: 'rhys',
                price: 9,
                metadata: { terms: TERMS, round: 2 }
            }),
            action(ActionType.CounterOffer, {
                playerId: 'ann',
                price: 7,
                metadata: { terms: TERMS, round: 2 }
            }),
            action(ActionType.OfferPurchase, {
                playerId: 'ann',
                railroadId: RailroadId.MP,
                linkId: TERMS.linkId,
                price: 2,
                metadata: { terms: TERMS, round: 2 }
            }),
            action(ActionType.CounterOffer, {
                playerId: 'rhys',
                price: 5,
                metadata: { terms: TERMS, round: 2 }
            })
        ]
        const [round] = historyRounds(actions, { name, startPlayerId: undefined })
        expect(texts(round.lines)).toEqual([
            'MP offered $4 for Beaumont–Lake Charles',
            'SP countered at $9',
            'MP countered at $7',
            'MP offered $2 for Beaumont–Lake Charles',
            'SP countered at $5'
        ])
        expect(round.lines.every((line) => line.style === LineStyle.Bargain)).toBe(true)
    })

    it('reads a played game’s rounds from its actions: every round from the setup on, each line keyed to its action', () => {
        const table = tableWhere(
            (_table, state) =>
                state.roundNumber() === 3 && state.machineState === MachineState.BuildingTrack,
            EVEN
        )
        const rounds = historyRounds(table.actions, {
            name,
            startPlayerId: table.state.startPlayerId
        })
        expect(rounds.map((round) => round.round)).toEqual([3, 2, 1, 0])
        const ids = new Set(table.actions.map((played) => played.id))
        for (const round of rounds) {
            for (const line of [...round.lines, ...round.bullMarket]) {
                expect(line.key === 'draw' || ids.has(line.actionId)).toBe(true)
            }
        }
        expect(rounds[1].bullMarket[0].text).toMatch(/ takes the Bull Market card \(\$\d+\)$/)
    })
})

describe('the step in History View', () => {
    it('is the last player action with the actions the engine took after it', () => {
        const user = action(ActionType.PassBid, { playerId: 'rhys', metadata: { round: 0 } })
        const system = award(0, AuctionKind.InitialAuction, 'dana', RailroadId.TP)
        const earlier = action(ActionType.PlaceBid, {
            playerId: 'dana',
            amount: 1,
            metadata: { round: 0 }
        })
        expect(viewedStep([earlier, user, system])).toEqual([user, system])
        expect(viewedStep([])).toEqual([])
    })
})
