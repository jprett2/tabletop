import {
    AuctionKind,
    MachineState,
    RailroadId,
    SaleParty,
    isAwardShare,
    isEndRound,
    isNoSale
} from '@tabletop/southern-pacific'
import {
    EVEN,
    LAYS_TRACK,
    SELLS_SHARES,
    isOver,
    lastAction,
    type Leanings,
    type Position
} from './scriptedSeats.js'

// The positions the harness's scenarios show, one for each scene of the table's design and each
// way a game ends. `scenarios.build.ts` plays seeded games of scripted seats to each and writes
// it to `src/scenarios/<slug>.json`; `model/scenarioFiles.spec.ts` checks every file still is
// the position it is named for.

// The MKT's initial auction with a bid and a pass, waiting on a seat that did not open it.
const initialAuction: Position = (_table, state) => {
    const auction = state.auction
    if (state.machineState !== MachineState.InitialAuction || !auction) return false
    const seats = auction.bidding.participants
    return (
        auction.railroadId === RailroadId.MKT &&
        seats.some((seat) => seat.passed) &&
        seats.filter((seat) => seat.bid !== undefined).length >= 2 &&
        state.currentBidderId() !== auction.bidding.auctioneerId
    )
}

// The MKT's free first link to build, out of McAlester.
const freeFirstLink: Position = (_table, state) =>
    state.machineState === MachineState.FreeBuild &&
    state.latestInitialAuctionRailroadId() === RailroadId.MKT

// A President in round two or later choosing to offer a share or skip, with shares unsold.
const offerStock: Position = (_table, state) =>
    state.machineState === MachineState.OfferingStock &&
    state.auction === undefined &&
    state.roundNumber() >= 2 &&
    state.unsoldShares(state.operatingRailroadId()) > 0

// An Offer Stock auction in round two or later: another seat has bid, and the President, who
// opened it, is to bid.
const offerStockAuction: Position = (_table, state) => {
    const auction = state.auction
    if (
        state.machineState !== MachineState.OfferingStock ||
        auction?.kind !== AuctionKind.OfferStock
    )
        return false
    const president = auction.bidding.auctioneerId
    return (
        state.roundNumber() >= 2 &&
        state.currentBidderId() === president &&
        auction.bidding.participants.some(
            (seat) => seat.playerId !== president && seat.bid !== undefined
        )
    )
}

// An Offer Stock auction just won by a seat that thereby became President, now building.
const offerStockNewPresident: Position = (table, state) => {
    const last = lastAction(table)
    const sale = isAwardShare(last) ? last.metadata?.sale : undefined
    return (
        state.machineState === MachineState.BuildingTrack &&
        sale?.kind === AuctionKind.OfferStock &&
        sale.becamePresident &&
        sale.formerPresidentId !== undefined
    )
}

// Building in round two or later, with links both to build and to buy.
const buildingWithRings: Position = (_table, state) => {
    if (state.machineState !== MachineState.BuildingTrack || state.roundNumber() < 2) return false
    const railroadId = state.operatingRailroadId()
    return (
        state.buildableLinks(railroadId).length >= 3 && state.buyableLinks(railroadId).length >= 2
    )
}

const saleAwaiting =
    (party: SaleParty): Position =>
    (_table, state) =>
        state.machineState === MachineState.SaleNegotiation && state.sale?.awaiting === party

// Paying dividends with at least three seats holding shares and something to pay.
const payDividends: Position = (_table, state) => {
    if (state.machineState !== MachineState.PayingDividends) return false
    const railroadId = state.operatingRailroadId()
    const holders = new Set(state.railroad(railroadId).owners)
    return holders.size >= 3 && state.maximumDividendPerShare(railroadId) >= 2
}

// The Bull Market's first offer, by the card's holder.
const bullMarketOffer: Position = (_table, state) =>
    state.machineState === MachineState.BullMarketOffer &&
    state.roundNumber() >= 2 &&
    state.activePlayerIds[0] === state.bullMarketHolderId &&
    state.railroads.filter((railroad) => state.unsoldShares(railroad.id) > 0).length >= 4

// A Bull Market share once around with a bid in and seats still to act.
const bullMarketAuction: Position = (_table, state) => {
    const auction = state.auction
    if (state.machineState !== MachineState.BullMarketAuction || !auction) return false
    const seats = auction.bidding.participants
    return (
        seats.filter((seat) => seat.bid !== undefined).length >= 2 &&
        seats.filter((seat) => seat.bid === undefined && !seat.passed).length >= 2
    )
}

// The next Bull Market offer, just after a share nobody bid on stayed unsold.
const bullMarketUnbid: Position = (table, state) =>
    state.machineState === MachineState.BullMarketOffer && isNoSale(lastAction(table))

// A finished game ended the given way: a railroad out of cubes, or every share held.
function gameEnd(by: 'cubes' | 'shares'): Position {
    return (table) => {
        if (!isOver(table)) return false
        const end = table.actions.findLast(isEndRound)?.metadata
        if (!end) return false
        return by === 'cubes'
            ? end.railroadsOutOfCubes.length > 0 && !end.allSharesHeld
            : end.allSharesHeld && end.railroadsOutOfCubes.length === 0
    }
}

export type Scenario = { slug: string; position: Position; lean: Leanings }

export const SCENARIOS: readonly Scenario[] = [
    { slug: 'initial-auction', position: initialAuction, lean: EVEN },
    { slug: 'free-first-link', position: freeFirstLink, lean: EVEN },
    { slug: 'offer-stock', position: offerStock, lean: EVEN },
    { slug: 'offer-stock-auction', position: offerStockAuction, lean: SELLS_SHARES },
    { slug: 'offer-stock-new-president', position: offerStockNewPresident, lean: SELLS_SHARES },
    { slug: 'building-with-rings', position: buildingWithRings, lean: EVEN },
    { slug: 'sale-offer', position: saleAwaiting(SaleParty.Seller), lean: { ...EVEN, buy: 0.9 } },
    {
        slug: 'sale-counter',
        position: saleAwaiting(SaleParty.Buyer),
        lean: { ...EVEN, buy: 0.9, counter: 0.9 }
    },
    { slug: 'pay-dividends', position: payDividends, lean: SELLS_SHARES },
    { slug: 'bull-market-offer', position: bullMarketOffer, lean: EVEN },
    { slug: 'bull-market-auction', position: bullMarketAuction, lean: SELLS_SHARES },
    { slug: 'bull-market-unbid', position: bullMarketUnbid, lean: { ...SELLS_SHARES, bid: 0.02 } },
    { slug: 'game-end-cubes', position: gameEnd('cubes'), lean: LAYS_TRACK },
    { slug: 'game-end-shares', position: gameEnd('shares'), lean: SELLS_SHARES }
]
