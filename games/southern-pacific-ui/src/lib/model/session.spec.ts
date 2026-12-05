import { afterEach, describe, expect, it, vi } from 'vitest'
import type { GameAction } from '@tabletop/common'
import { GameSession } from '@tabletop/frontend-components'
import {
    ActionType,
    AuctionKind,
    MachineState,
    RailroadId,
    SaleParty,
    winnerId
} from '@tabletop/southern-pacific'
import {
    act,
    disposeSessions,
    edited,
    firstRound,
    hydrated,
    mktBuilding,
    offeringBullShares,
    onTheClock,
    openSessionHoldingSaves,
    openSessionOn,
    operateAt,
    playInitialAuction,
    OPENING,
    seatId,
    startTable,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import { LAYS_TRACK, isOver, tableWhere } from '$lib/testing/scriptedSeats.js'
import { pickLayout } from '$lib/utils/mapLabels.js'
import { LinkTargetKind, OperatingStep, PickStep } from './session.svelte.js'

afterEach(() => {
    disposeSessions()
    vi.restoreAllMocks()
})

function spyOnApply() {
    return vi.spyOn(GameSession.prototype, 'applyAction').mockResolvedValue()
}

function sent(apply: ReturnType<typeof spyOnApply>): GameAction[] {
    return apply.mock.calls.map(([action]) => action)
}

// The MKT's operation after its President, Ann, offered $7 for the MP's McAlester–Paris.
function offered(price = 7): PlayedTable {
    return act(mktBuilding(), {
        type: ActionType.OfferPurchase,
        railroadId: RailroadId.MKT,
        linkId: 'mcalester~paris',
        price
    })
}

// The MKT, Ann's railroad, about to pay dividends: Ann holds its President's share and Dana and
// Tovah have bought one each.
function mktDividends(): PlayedTable {
    return edited(firstRound(), (state) => {
        const mkt = state.railroad(RailroadId.MKT)
        mkt.owners.push('dana', 'tovah', 'ann')
        mkt.treasury = 9
        operateAt(state, RailroadId.MKT, MachineState.PayingDividends)
    })
}

describe('the step on the table', () => {
    it('names the initial auction, its railroad and its opener in the band, for every seat', async () => {
        const session = await openSessionOn(startTable(4))
        expect(session.band).toEqual({
            railroadId: RailroadId.SP,
            title: 'SP · President’s share',
            aside: 'Opened by Dana'
        })
        expect(session.auction).toMatchObject({
            kind: AuctionKind.InitialAuction,
            railroadId: RailroadId.SP,
            currentBidderId: 'dana',
            smallestBid: 0
        })
    })

    it('offers the free first link out of the new railroad’s home city, ringed Free, to its President only', async () => {
        let table = startTable(4)
        while (table.state.machineState === MachineState.InitialAuction) {
            table =
                table.state.auction?.bidding.highBid === undefined
                    ? act(table, { type: ActionType.PlaceBid, amount: 0 })
                    : act(table, { type: ActionType.PassBid })
        }
        expect(table.state.machineState).toBe(MachineState.FreeBuild)
        const session = await openSessionOn(table)
        const home = hydrated(table).homeLinks(RailroadId.SP)
        expect(home.length).toBeGreaterThan(1)
        expect(session.linkTargets).toEqual(
            home.map((linkId) => ({ linkId, kind: LinkTargetKind.Free }))
        )
        expect(session.pickStep).toBe(PickStep.Free)
        expect(session.band).toEqual({
            railroadId: RailroadId.SP,
            title: 'SP · Build the free first link',
            aside: 'Dana is President'
        })
        const apply = spyOnApply()
        await session.clickLink('beaumont~houston')
        expect(sent(apply)).toMatchObject([
            {
                type: ActionType.BuildTrack,
                playerId: 'dana',
                railroadId: RailroadId.SP,
                linkId: 'beaumont~houston'
            }
        ])
        session.setViewingAsNonActivePlayer(true)
        expect(session.linkTargets).toEqual([])
    })

    it('shows Offer Stock with the treasury and unsold shares, and sends Offer a share and Skip', async () => {
        const session = await openSessionOn(firstRound())
        expect(session.operation).toMatchObject({
            railroadId: RailroadId.SP,
            step: OperatingStep.OfferStock,
            presidentId: 'tovah',
            unsold: 4
        })
        expect(session.band).toEqual({
            railroadId: RailroadId.SP,
            title: 'SP · Offer stock',
            aside: 'Treasury $16 · 4 unsold'
        })
        expect(session.mayOfferStock).toBe(true)
        const apply = spyOnApply()
        await session.offerStock()
        await session.skipStep()
        expect(sent(apply)).toMatchObject([
            { type: ActionType.OfferStock, playerId: 'tovah', railroadId: RailroadId.SP },
            { type: ActionType.SkipStep, playerId: 'tovah', railroadId: RailroadId.SP }
        ])
    })

    it('offers no share to sell when the operating railroad has none unsold, only Skip', async () => {
        const table = edited(firstRound(), (state) => {
            state.railroad(RailroadId.SP).owners.push('dana', 'rhys', 'ann', 'tovah')
        })
        const session = await openSessionOn(table)
        expect(session.operation?.unsold).toBe(0)
        expect(session.mayOfferStock).toBe(false)
        const apply = spyOnApply()
        await session.offerStock()
        expect(sent(apply)).toEqual([])
    })

    it('runs an Offer Stock auction under the operating railroad’s band', async () => {
        const table = act(firstRound(), { type: ActionType.OfferStock, railroadId: RailroadId.SP })
        const session = await openSessionOn(table)
        expect(session.band).toEqual({
            railroadId: RailroadId.SP,
            title: 'SP · Offer stock',
            aside: 'Treasury $16 · 4 unsold'
        })
        expect(session.auction).toMatchObject({ kind: AuctionKind.OfferStock, openerId: 'tovah' })
        expect(session.bidRange).toEqual({ lowest: 0, highest: 6 })
        expect(session.mayPass).toBe(false)
    })
})

describe('building and buying track', () => {
    it('rings every link the railroad may build "$5" and every link it may buy "Buy", and counts what is left', async () => {
        const table = mktBuilding()
        const state = hydrated(table)
        const session = await openSessionOn(table)
        expect(session.operation).toMatchObject({
            railroadId: RailroadId.MKT,
            step: OperatingStep.BuildOrBuy,
            presidentId: 'ann',
            treasury: 20,
            buildsLeft: 3,
            buysLeft: 3
        })
        expect(session.band).toEqual({
            railroadId: RailroadId.MKT,
            title: 'MKT · Build or buy track',
            aside: 'Treasury $20 · Build 3 left · Buy 3 left'
        })
        const builds = state.buildableLinks(RailroadId.MKT)
        const buys = state.buyableLinks(RailroadId.MKT)
        expect(buys).toContain('mcalester~paris')
        expect(session.linkTargets).toEqual([
            ...builds.map((linkId) => ({ linkId, kind: LinkTargetKind.Build })),
            ...buys.map((linkId) => ({ linkId, kind: LinkTargetKind.Buy }))
        ])
        expect(session.pickStep).toBe(PickStep.Build)
    })

    it('builds a ringed link with one press, and finishes with Done', async () => {
        const session = await openSessionOn(mktBuilding())
        const apply = spyOnApply()
        await session.clickLink('acme~plainview')
        await session.finishTrack()
        expect(sent(apply)).toMatchObject([
            {
                type: ActionType.BuildTrack,
                playerId: 'ann',
                railroadId: RailroadId.MKT,
                linkId: 'acme~plainview'
            },
            { type: ActionType.FinishTrack, playerId: 'ann', railroadId: RailroadId.MKT }
        ])
    })

    it('rings nothing once the builds and the buys are used up', async () => {
        const table = edited(mktBuilding(), (state) => {
            state.currentOperation().built = 3
            state.currentOperation().bought = 3
        })
        const session = await openSessionOn(table)
        expect(session.linkTargets).toEqual([])
        expect(session.operation).toMatchObject({ buildsLeft: 0, buysLeft: 0 })
    })

    it('rings no link for another seat watching the build', async () => {
        const table = mktBuilding()
        const session = await openSessionOn(table)
        session.setViewingAsNonActivePlayer(true)
        expect(session.linkTargets).toEqual([])
        expect(session.band.title).toBe('MKT · Build or buy track')
    })

    it('tags each ring and places the city names clear of the rings, and back when they go', async () => {
        const session = await openSessionOn(mktBuilding())
        const tags = new Map([
            [LinkTargetKind.Build, '$5'],
            [LinkTargetKind.Buy, 'Buy']
        ])
        expect(session.rings.length).toBeGreaterThan(0)
        expect(session.rings).toEqual(
            session.linkTargets.map((target) => ({
                linkId: target.linkId,
                tag: tags.get(target.kind)
            }))
        )
        expect(session.cityLabels).toEqual(pickLayout(session.rings).labels)
        expect(session.placedRings).toEqual(pickLayout(session.rings).rings)
        expect(session.cityLabels).not.toEqual(pickLayout([]).labels)
        session.setViewingAsNonActivePlayer(true)
        expect(session.rings).toEqual([])
        expect(session.placedRings).toEqual([])
        expect(session.cityLabels).toEqual(pickLayout([]).labels)
    })
})

describe('a track sale', () => {
    it('stages a Buy ring and asks the buyer for a price from $0 to the treasury, Undo popping the stage', async () => {
        const session = await openSessionOn(mktBuilding())
        const apply = spyOnApply()
        await session.clickLink('mcalester~paris')
        expect(sent(apply)).toEqual([])
        expect(session.purchase).toEqual({
            linkId: 'mcalester~paris',
            buyerRailroadId: RailroadId.MKT,
            sellerRailroadId: RailroadId.MP,
            range: { lowest: 0, highest: 20 },
            onePresident: false
        })
        expect(session.band).toEqual({
            railroadId: RailroadId.MKT,
            title: 'MKT · Offer for McAlester–Paris',
            aside: 'Treasury $20 · Build 3 left · Buy 3 left'
        })
        expect(session.hasLocalSelection).toBe(true)
        await session.undo()
        expect(session.purchase).toBeUndefined()
        expect(apply).not.toHaveBeenCalled()
    })

    it('sends the offer at the price named, and a second press on the staged ring unstages it', async () => {
        const session = await openSessionOn(mktBuilding())
        await session.clickLink('mcalester~paris')
        await session.clickLink('mcalester~paris')
        expect(session.purchase).toBeUndefined()
        await session.clickLink('mcalester~paris')
        const apply = spyOnApply()
        await session.offerPurchase(21)
        await session.offerPurchase(7)
        expect(sent(apply)).toMatchObject([
            {
                type: ActionType.OfferPurchase,
                playerId: 'ann',
                railroadId: RailroadId.MKT,
                linkId: 'mcalester~paris',
                price: 7
            }
        ])
    })

    it('marks a buy from a railroad the same player presides over as one purchase', async () => {
        const table = edited(mktBuilding(), (state) => {
            state.railroad(RailroadId.MP).presidentId = 'ann'
            state.railroad(RailroadId.MP).owners = ['ann']
        })
        const session = await openSessionOn(table)
        await session.clickLink('mcalester~paris')
        expect(session.purchase?.onePresident).toBe(true)
    })

    it('shows the seller’s President the offer in the buyer’s band, with Accept, Counter and Decline', async () => {
        const table = offered(7)
        expect(onTheClock(table)).toBe('rhys')
        const session = await openSessionOn(table)
        expect(session.sale).toEqual({
            linkId: 'mcalester~paris',
            buyerRailroadId: RailroadId.MKT,
            sellerRailroadId: RailroadId.MP,
            price: 7,
            awaiting: SaleParty.Seller,
            awaitedPlayerId: 'rhys',
            counterRange: { lowest: 0, highest: 20 }
        })
        expect(session.answeringSale).toBe(true)
        expect(session.band).toEqual({
            railroadId: RailroadId.MKT,
            title: 'MKT offers $7 for McAlester–Paris',
            aside: 'Your answer for MP'
        })
        expect(session.mayWithdraw).toBe(false)
        const apply = spyOnApply()
        await session.counterOffer(7)
        await session.counterOffer(9)
        await session.acceptOffer()
        await session.declineOffer()
        expect(sent(apply)).toMatchObject([
            { type: ActionType.CounterOffer, playerId: 'rhys', price: 9 },
            { type: ActionType.AcceptOffer, playerId: 'rhys' },
            { type: ActionType.DeclineOffer, playerId: 'rhys' }
        ])
    })

    it('names who answers for the seller to anyone else watching', async () => {
        const session = await openSessionOn(offered(7))
        session.setViewingAsNonActivePlayer(true)
        expect(session.answeringSale).toBe(false)
        expect(session.band.aside).toBe('Rhys answers for MP')
    })

    it('after a counter, shows the buyer Accept, Counter and Withdraw', async () => {
        const table = act(offered(7), { type: ActionType.CounterOffer, price: 9 })
        expect(onTheClock(table)).toBe('ann')
        const session = await openSessionOn(table)
        expect(session.sale).toMatchObject({ price: 9, awaiting: SaleParty.Buyer })
        expect(session.band).toEqual({
            railroadId: RailroadId.MKT,
            title: 'MP counters at $9 · McAlester–Paris',
            aside: 'Treasury $20 · Build 3 left · Buy 3 left'
        })
        expect(session.mayWithdraw).toBe(true)
        expect(session.mayDecline).toBe(false)
        const apply = spyOnApply()
        await session.withdrawOffer()
        await session.declineOffer()
        expect(sent(apply)).toMatchObject([{ type: ActionType.WithdrawOffer, playerId: 'ann' }])
    })

    it('plays the rulebook’s Build/Buy example through the session: $7 offered, $9 countered and accepted, MP $8 to $5, MKT $11 to $14', async () => {
        let table = mktBuilding()
        let session = await openSessionOn(table)
        expect(session.railroadCards.map((card) => card.income)).toEqual([5, 6, 8, 8, 6, 5])
        table = act(table, {
            type: ActionType.BuildTrack,
            railroadId: RailroadId.MKT,
            linkId: 'acme~plainview'
        })
        session = await openSessionOn(table)
        await session.clickLink('mcalester~paris')
        let apply = spyOnApply()
        await session.offerPurchase(7)
        const [offer] = sent(apply)
        apply.mockRestore()
        table = act(table, { ...offer, type: ActionType.OfferPurchase })

        session = await openSessionOn(table)
        expect(session.myPlayerId).toBe('rhys')
        apply = spyOnApply()
        await session.counterOffer(9)
        const [counter] = sent(apply)
        apply.mockRestore()
        table = act(table, { ...counter, type: ActionType.CounterOffer })

        session = await openSessionOn(table)
        expect(session.myPlayerId).toBe('ann')
        apply = spyOnApply()
        await session.acceptOffer()
        const [accept] = sent(apply)
        apply.mockRestore()
        table = act(table, { ...accept, type: ActionType.AcceptOffer })

        session = await openSessionOn(table)
        const incomes = new Map(session.railroadCards.map((card) => [card.railroadId, card.income]))
        expect(incomes.get(RailroadId.MP)).toBe(5)
        expect(incomes.get(RailroadId.MKT)).toBe(14)
        expect(session.operation).toMatchObject({ treasury: 6, buildsLeft: 2, buysLeft: 2 })
        expect(session.gameState.linkOwner('mcalester~paris')).toBe(RailroadId.MKT)
    })

    it('outlines the link under offer for every seat', async () => {
        const session = await openSessionOn(offered(7))
        expect(session.saleLinkId).toBe('mcalester~paris')
        session.setViewingAsNonActivePlayer(true)
        expect(session.saleLinkId).toBe('mcalester~paris')
    })
})

describe('the Bull Market offers', () => {
    it('names the card’s holder in the band and sends an offer of a railroad’s share, or Pass', async () => {
        const session = await openSessionOn(offeringBullShares('Ann', 'Tovah'))
        expect(session.myPlayerId).toBe('tovah')
        expect(session.band).toEqual({
            title: 'Bull Market · offer a share',
            aside: 'Ann holds the card',
            bullMarketCard: true
        })
        const apply = spyOnApply()
        await session.offerBullShare(RailroadId.SLSF)
        await session.passOffer()
        expect(sent(apply)).toMatchObject([
            { type: ActionType.OfferBullShare, playerId: 'tovah', railroadId: RailroadId.SLSF },
            { type: ActionType.PassOffer, playerId: 'tovah' }
        ])
    })
})

// Rhys holds the card and has offered an SLSF share: the bidding goes once around from his left.
function bullAuction(): PlayedTable {
    return act(offeringBullShares('Rhys', 'Rhys'), {
        type: ActionType.OfferBullShare,
        railroadId: RailroadId.SLSF
    })
}

describe('the auction panel', () => {
    it('shows each bidder as a token in bidding order from the opener: the seat to bid, the high bid, a passed seat and a seat yet to bid', async () => {
        let table = startTable(4)
        table = act(table, { type: ActionType.PlaceBid, amount: 3 })
        table = act(table, { type: ActionType.PlaceBid, amount: 4 })
        table = act(table, { type: ActionType.PassBid })
        const session = await openSessionOn(table)
        expect(session.auctionTokens).toEqual([
            { playerId: 'dana', bid: 3, passed: false, toBid: false, high: false },
            { playerId: 'rhys', bid: 4, passed: false, toBid: false, high: true },
            { playerId: 'ann', bid: undefined, passed: true, toBid: false, high: false },
            { playerId: 'tovah', bid: undefined, passed: false, toBid: true, high: false }
        ])
    })

    it('goes once around a Bull Market share from the offerer’s left, the offerer last', async () => {
        let table = bullAuction()
        let session = await openSessionOn(table)
        expect(session.auctionTokens.map((token) => token.playerId)).toEqual([
            'ann',
            'tovah',
            'dana',
            'rhys'
        ])
        expect(session.auctionTokens[0]).toMatchObject({ toBid: true })
        table = act(table, { type: ActionType.PlaceBid, amount: 2 })
        table = act(table, { type: ActionType.PlaceBid, amount: 4 })
        disposeSessions()
        session = await openSessionOn(table)
        expect(session.auctionTokens).toEqual([
            { playerId: 'ann', bid: 2, passed: false, toBid: false, high: false },
            { playerId: 'tovah', bid: 4, passed: false, toBid: false, high: true },
            { playerId: 'dana', bid: undefined, passed: false, toBid: true, high: false },
            { playerId: 'rhys', bid: undefined, passed: false, toBid: false, high: false }
        ])
        expect(session.band).toEqual({
            title: 'Bull Market · SLSF share',
            aside: 'Offered by Rhys · once around'
        })
    })

    it('offers the opener no Pass before the first bid, and Pass to the next seat once a bid stands', async () => {
        let table = startTable(4)
        let session = await openSessionOn(table)
        expect(session.myPlayerId).toBe('dana')
        expect(session.bidding).toBe(true)
        expect(session.mayPass).toBe(false)
        table = act(table, { type: ActionType.PlaceBid, amount: 0 })
        disposeSessions()
        session = await openSessionOn(table)
        expect(session.myPlayerId).toBe('rhys')
        expect(session.mayPass).toBe(true)
    })

    it('offers Pass to every seat in a Bull Market auction, the offerer included', async () => {
        let table = bullAuction()
        for (const seat of ['ann', 'tovah', 'dana', 'rhys']) {
            const session = await openSessionOn(table)
            expect(session.myPlayerId).toBe(seat)
            expect(session.mayPass).toBe(true)
            disposeSessions()
            table = act(table, { type: ActionType.PassBid })
        }
        expect(table.state.machineState).not.toBe(MachineState.BullMarketAuction)
    })

    it('shows the President’s share in an initial auction and one share in every other', async () => {
        const initial = await openSessionOn(startTable(4))
        expect(initial.auctionShare).toEqual({ railroadId: RailroadId.SP, president: true })
        disposeSessions()
        const bull = await openSessionOn(bullAuction())
        expect(bull.auctionShare).toEqual({ railroadId: RailroadId.SLSF, president: false })
    })

    it('shows no tokens and no share outside an auction', async () => {
        const session = await openSessionOn(firstRound())
        expect(session.auctionTokens).toEqual([])
        expect(session.auctionShare).toBeUndefined()
    })
})

describe('the map', () => {
    it('shows each city’s value now: $3 reached by one railroad, $2 by two, nothing by none', async () => {
        const session = await openSessionOn(mktBuilding())
        expect(session.cityValues.get('acme')).toBe(3)
        expect(session.cityValues.get('mcalester')).toBe(2)
        expect(session.cityValues.get('amarillo')).toBe(0)
        expect([...session.cityValues.keys()].length).toBe(34)
    })

    it('knows each built link’s railroad, and none for a free link', async () => {
        const session = await openSessionOn(mktBuilding())
        expect(session.linkOwners.get('mcalester~paris')).toBe(RailroadId.MP)
        expect(session.linkOwners.get('acme~oklahoma-city')).toBe(RailroadId.MKT)
        expect(session.linkOwners.has('acme~plainview')).toBe(false)
    })
})

describe('paying dividends', () => {
    it('shows the income, the treasury it joins and the most a share may be paid', async () => {
        const session = await openSessionOn(mktDividends())
        expect(session.operation?.step).toBe(OperatingStep.PayDividends)
        const income = session.gameState.income(RailroadId.MKT)
        expect(session.dividends).toEqual({
            railroadId: RailroadId.MKT,
            income,
            treasury: 9,
            highest: Math.floor((9 + income) / 4),
            holdings: [
                { playerId: 'dana', shares: 1 },
                { playerId: 'ann', shares: 2 },
                { playerId: 'tovah', shares: 1 }
            ]
        })
        expect(session.band).toEqual({
            railroadId: RailroadId.MKT,
            title: 'MKT · Pay dividends',
            aside: `Income $${income} · Treasury $9 + $${income}`
        })
    })

    it('sends the amount a share chosen within the bound, and Skip', async () => {
        const session = await openSessionOn(mktDividends())
        const highest = session.dividends?.highest ?? 0
        const apply = spyOnApply()
        await session.payDividends(highest + 1)
        await session.payDividends(2)
        await session.skipStep()
        expect(sent(apply)).toMatchObject([
            {
                type: ActionType.PayDividends,
                playerId: 'ann',
                railroadId: RailroadId.MKT,
                perShare: 2
            },
            { type: ActionType.SkipStep, playerId: 'ann', railroadId: RailroadId.MKT }
        ])
    })
})

describe('the railroads and the progress', () => {
    it('gives each railroad its President, figures and share circles, President first, in Railroad Order', async () => {
        const table = edited(firstRound(), (state) => {
            state.railroad(RailroadId.MKT).owners.push('tovah', 'dana', 'ann')
        })
        const session = await openSessionOn(table)
        expect(session.railroadCards.map((card) => card.railroadId)).toEqual([
            RailroadId.SP,
            RailroadId.TP,
            RailroadId.MP,
            RailroadId.MKT,
            RailroadId.SLSF,
            RailroadId.GHH
        ])
        const mkt = session.railroadCards[3]
        const state = hydrated(table)
        expect(mkt).toEqual({
            railroadId: RailroadId.MKT,
            presidentId: 'ann',
            treasury: 20,
            income: state.income(RailroadId.MKT),
            cubesLeft: 14,
            shares: { holders: ['ann', 'ann', 'dana', 'tovah'], unsold: 1 }
        })
    })

    it('marks the operating railroad and, in an auction, the railroad on the block', async () => {
        let session = await openSessionOn(mktBuilding())
        expect(session.activeRailroadId).toBe(RailroadId.MKT)
        session = await openSessionOn(startTable(4))
        expect(session.activeRailroadId).toBe(RailroadId.SP)
    })

    it('reads "Initial auctions" before the first round, then the round, the most cubes placed and the shares held', async () => {
        let session = await openSessionOn(startTable(4))
        expect(session.progress).toEqual({
            label: 'Initial auctions',
            cubesPlaced: 0,
            cubesTotal: 15,
            sharesHeld: 0,
            sharesTotal: 30
        })
        const table = OPENING.slice(0, 2).reduce(playInitialAuction, startTable(4))
        session = await openSessionOn(table)
        expect(session.progress).toEqual({
            label: 'Initial auctions',
            cubesPlaced: 1,
            cubesTotal: 15,
            sharesHeld: 2,
            sharesTotal: 30
        })
        session = await openSessionOn(mktBuilding())
        expect(session.progress).toEqual({
            label: 'Round 1',
            cubesPlaced: 2,
            cubesTotal: 15,
            sharesHeld: 6,
            sharesTotal: 30
        })
    })

    it('names the seat to act from the active players, for the status chips and the waiting view', async () => {
        const session = await openSessionOn(offered(7))
        expect(session.actingPlayerId).toBe('rhys')
    })

    it('strips the railroads in order, the current one marked and those done this round dimmed', async () => {
        let session = await openSessionOn(mktBuilding())
        expect(session.railroadStrip).toEqual([
            { railroadId: RailroadId.SP, current: false, done: true },
            { railroadId: RailroadId.TP, current: false, done: true },
            { railroadId: RailroadId.MP, current: false, done: true },
            { railroadId: RailroadId.MKT, current: true, done: false },
            { railroadId: RailroadId.SLSF, current: false, done: false },
            { railroadId: RailroadId.GHH, current: false, done: false }
        ])
        session = await openSessionOn(OPENING.slice(0, 1).reduce(playInitialAuction, startTable(4)))
        expect(session.railroadStrip.slice(0, 2)).toEqual([
            { railroadId: RailroadId.SP, current: false, done: true },
            { railroadId: RailroadId.TP, current: true, done: false }
        ])
    })

    it('lists every seat’s cash in seat order, for the status block', async () => {
        const session = await openSessionOn(firstRound())
        expect(session.seatCash).toEqual([
            { playerId: 'dana', cash: 15 },
            { playerId: 'rhys', cash: 15 },
            { playerId: 'ann', cash: 5 },
            { playerId: 'tovah', cash: 6 }
        ])
    })

    it('marks the railroads a Bull Market offerer may put up as the cards to pick, and no card otherwise', async () => {
        let session = await openSessionOn(offeringBullShares('Ann', 'Tovah'))
        expect(session.selectableRailroadIds).toEqual([
            RailroadId.SP,
            RailroadId.TP,
            RailroadId.MP,
            RailroadId.MKT,
            RailroadId.SLSF,
            RailroadId.GHH
        ])
        session = await openSessionOn(mktBuilding())
        expect(session.selectableRailroadIds).toEqual([])
    })
})

// A finished four-seat game of scripted seats.
function finished(): PlayedTable {
    return tableWhere(isOver, LAYS_TRACK)
}

describe('the players panel', () => {
    it('gives each seat its cash, a count per railroad held in Railroad Order with its Presidencies, and its shares, in seat order', async () => {
        const table = edited(firstRound(), (state) => {
            state.railroad(RailroadId.MKT).owners.push('tovah', 'dana', 'ann')
            state.railroad(RailroadId.SP).owners.push('ann')
        })
        const session = await openSessionOn(table)
        expect(session.playerCards.map((card) => card.playerId)).toEqual([
            'dana',
            'rhys',
            'ann',
            'tovah'
        ])
        const ann = session.playerCards[2]
        expect(ann).toEqual({
            playerId: 'ann',
            cash: hydrated(table).getPlayerState('ann').cash,
            holdings: [
                { railroadId: RailroadId.SP, count: 1, president: false },
                { railroadId: RailroadId.MKT, count: 2, president: true }
            ],
            shares: 3,
            holdsCard: false,
            toAct: false
        })
        expect(session.playerCards[3]).toMatchObject({ toAct: true, shares: 3 })
    })

    it('marks the Bull Market card’s holder and the seat to act', async () => {
        const session = await openSessionOn(offeringBullShares('Rhys', 'Ann'))
        expect(
            session.playerCards.map(({ playerId, holdsCard, toAct }) => ({
                playerId,
                holdsCard,
                toAct
            }))
        ).toEqual([
            { playerId: 'dana', holdsCard: false, toAct: false },
            { playerId: 'rhys', holdsCard: true, toAct: false },
            { playerId: 'ann', holdsCard: false, toAct: true },
            { playerId: 'tovah', holdsCard: false, toAct: false }
        ])
        expect(session.band.bullMarketCard).toBe(true)
    })

    it('counts no shares for a seat that holds none', async () => {
        const session = await openSessionOn(startTable(4))
        expect(session.playerCards.every((card) => card.shares === 0)).toBe(true)
        expect(session.playerCards.every((card) => card.holdings.length === 0)).toBe(true)
    })
})

describe('the end of the game', () => {
    it('names the winner in the band, with the round the game ended after, and ranks every seat by cash', async () => {
        const table = finished()
        const state = hydrated(table)
        const session = await openSessionOn(table)
        const winner = state.winningPlayerIds[0]
        expect(session.band).toEqual({
            title: `${session.getPlayerName(winner)} wins`,
            aside: `Game over after round ${state.roundNumber()}`
        })
        const cash = state.players.map((player) => player.cash).toSorted((a, b) => b - a)
        expect(session.ranking.map((seat) => seat.cash)).toEqual(cash)
        expect(session.ranking[0]).toMatchObject({ playerId: winner, place: 1, winner: true })
        expect(session.ranking.map((seat) => seat.place)).toEqual([1, 2, 3, 4])
        expect(session.ranking.filter((seat) => seat.winner)).toHaveLength(1)
        expect(session.tiebreak).toBeUndefined()
    })

    // Two seats tied on the most cash, the Bull Market card with the seat at `holderIndex`.
    function tiedFinish(holderIndex: number): PlayedTable {
        return edited(finished(), (state) => {
            const most = Math.max(...state.players.map((player) => player.cash)) + 1
            state.players[0].cash = most
            state.players[1].cash = most
            state.bullMarketHolderId = state.turnManager.turnOrder[holderIndex]
            state.winningPlayerIds = [winnerId(state)]
        })
    }

    it('names the tiebreak in one line when the card’s holder wins a tie on cash, the winner first', async () => {
        const table = tiedFinish(1)
        const state = hydrated(table)
        const winner = state.winningPlayerIds[0]
        expect(winner).toBe(state.bullMarketHolderId)
        const session = await openSessionOn(table)
        expect(session.tiebreak).toBe(
            `${session.getPlayerName(winner)} wins the tie on $${state.players[0].cash} · Bull Market card`
        )
        expect(session.ranking[0]).toMatchObject({ playerId: winner, winner: true, place: 1 })
        expect(session.ranking[1]).toMatchObject({ winner: false, place: 2 })
    })

    it('does not give the card to a tie’s winner who does not hold it', async () => {
        const table = tiedFinish(2)
        const state = hydrated(table)
        const winner = state.winningPlayerIds[0]
        expect(winner).not.toBe(state.bullMarketHolderId)
        const session = await openSessionOn(table)
        expect(session.tiebreak).toBe(
            `${session.getPlayerName(winner)} wins the tie on $${state.players[0].cash} · nearest the Bull Market card`
        )
        expect(session.ranking[0]).toMatchObject({ playerId: winner, winner: true, place: 1 })
    })

    it('shows no ranking before the game ends', async () => {
        const session = await openSessionOn(firstRound())
        expect(session.ranking).toEqual([])
        expect(session.tiebreak).toBeUndefined()
    })
})

describe('a save in flight', () => {
    it('keeps the step on show but offers no target and takes no press until the save lands', async () => {
        const { session, release } = await openSessionHoldingSaves(mktBuilding())
        expect(session.canAct).toBe(true)
        const pending = session.clickLink('acme~plainview')
        expect(session.busy).toBe(true)
        expect(session.canAct).toBe(false)
        expect(session.linkTargets).toEqual([])
        expect(session.pickStep).toBe(PickStep.Build)
        expect(session.operation?.step).toBe(OperatingStep.BuildOrBuy)
        const apply = vi.spyOn(GameSession.prototype, 'applyAction')
        await session.clickLink('amarillo~plainview')
        await session.finishTrack()
        await session.clickLink('mcalester~paris')
        expect(session.purchase).toBeUndefined()
        expect(apply).not.toHaveBeenCalled()
        release()
        await pending
        await session.waitForVisibleTransitionSettled()
        expect(session.canAct).toBe(true)
    })

    it('never acts for a seat that is not on the clock', async () => {
        const session = await openSessionOn(mktBuilding())
        session.setViewingAsNonActivePlayer(true)
        expect(session.myPlayerId).not.toBe(seatId('Ann'))
        expect(session.canAct).toBe(false)
        const apply = spyOnApply()
        await session.finishTrack()
        expect(apply).not.toHaveBeenCalled()
    })
})
