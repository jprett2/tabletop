import { isCallGameAction, type GameAction } from '@tabletop/common'
import {
    AuctionKind,
    OperationStep,
    RailroadId,
    SaleParty,
    isAcceptOffer,
    isAwardBullMarketCard,
    isAwardShare,
    isBuildTrack,
    isCounterOffer,
    isDeclineOffer,
    isEndGame,
    isEndRound,
    isFinishTrack,
    isNoSale,
    isOfferBullShare,
    isOfferPurchase,
    isOfferStock,
    isPassBid,
    isPassOffer,
    isPayDividends,
    isPlaceBid,
    isSkipStep,
    isWithdrawOffer,
    type IncomeChange,
    type SaleTerms
} from '@tabletop/southern-pacific'
import { linkName, railroadShortName } from './mapNames.js'

// How a history line is set: plain; shaded for a change of Presidency or of the Bull Market
// card's holder; italic for an offer or answer still being bargained over.
export enum LineStyle {
    Plain = 'Plain',
    Shaded = 'Shaded',
    Bargain = 'Bargain'
}

export type DescribedLine = { text: string; style: LineStyle }

// What a description needs beyond the action: each seat's name, and, for a counter, which side
// of the sale made it (counters alternate, the seller first).
export type DescribeContext = {
    name: (playerId: string) => string
    counteredBy?: SaleParty
}

// "a T&P share", "an SLSF share": the article as the initials are read aloud.
const AN: ReadonlySet<RailroadId> = new Set([
    RailroadId.SP,
    RailroadId.MP,
    RailroadId.MKT,
    RailroadId.SLSF
])

export function aShareOf(railroadId: RailroadId): string {
    return `${AN.has(railroadId) ? 'an' : 'a'} ${railroadShortName(railroadId)} share`
}

// The one line naming what broke a tie on cash: the card when its holder won the tie, else the
// card only as the seat the tie was counted from. The end panel and History both use it.
export function tiebreakLine(winnerName: string, cash: number, winnerHoldsCard: boolean): string {
    const breaker = winnerHoldsCard ? 'Bull Market card' : 'nearest the Bull Market card'
    return `${winnerName} wins the tie on $${cash} · ${breaker}`
}

// The incomes a build or sale changed, in Railroad Order: "T&P $9 → $11, MKT $15 → $14".
export function incomeChanges(incomes: readonly IncomeChange[]): string {
    return incomes
        .filter((change) => change.before !== change.after)
        .map(
            (change) =>
                `${railroadShortName(change.railroadId)} $${change.before} → $${change.after}`
        )
        .join(', ')
}

function withIncomes(text: string, incomes: readonly IncomeChange[] | undefined): string {
    const changes = incomeChanges(incomes ?? [])
    return changes ? `${text} · ${changes}` : text
}

function plain(text: string): DescribedLine[] {
    return [{ text, style: LineStyle.Plain }]
}

function bargain(text: string): DescribedLine[] {
    return [{ text, style: LineStyle.Bargain }]
}

function sale(terms: SaleTerms, incomes: readonly IncomeChange[] | undefined): DescribedLine[] {
    return plain(
        withIncomes(
            `${railroadShortName(terms.buyerRailroadId)} bought ${linkName(terms.linkId)} from ${railroadShortName(terms.sellerRailroadId)} for $${terms.price}`,
            incomes
        )
    )
}

// The lines one action reads as in the history, from its input and the metadata the engine
// recorded: none for an action that changes nothing a player sees.
export function describeAction(action: GameAction, context: DescribeContext): DescribedLine[] {
    const { name } = context
    const who = action.playerId ? name(action.playerId) : ''
    if (isPlaceBid(action)) {
        return plain(`${who} bid $${action.amount}`)
    }
    if (isPassBid(action)) {
        return plain(`${who} passed`)
    }
    if (isAwardShare(action)) {
        const sold = action.metadata?.sale
        if (!sold) return []
        const buyer = name(sold.buyerId)
        const railroad = railroadShortName(sold.railroadId)
        if (sold.kind === AuctionKind.InitialAuction) {
            return plain(`${buyer} bought the ${railroad} President’s share for $${sold.price}`)
        }
        const bought = plain(`${buyer} bought ${aShareOf(sold.railroadId)} for $${sold.price}`)
        return sold.becamePresident
            ? [
                  ...bought,
                  { text: `${buyer} is now President of ${railroad}`, style: LineStyle.Shaded }
              ]
            : bought
    }
    if (isBuildTrack(action)) {
        const railroad = railroadShortName(action.railroadId)
        const link = linkName(action.linkId)
        const cost = action.metadata?.cost
        const built =
            cost === 0
                ? `${railroad} built ${link} (free)`
                : `${railroad} built ${link} for $${cost ?? ''}`
        return plain(withIncomes(built, action.metadata?.incomes))
    }
    if (isOfferStock(action)) {
        return plain(`${who} offered ${aShareOf(action.railroadId)}`)
    }
    if (isSkipStep(action)) {
        const railroad = railroadShortName(action.railroadId)
        return action.metadata?.step === OperationStep.PayDividends
            ? plain(`${railroad} paid no dividend`)
            : plain(`${railroad} offered no share`)
    }
    if (isFinishTrack(action)) {
        return plain(`${railroadShortName(action.railroadId)} finished building`)
    }
    if (isOfferPurchase(action)) {
        const metadata = action.metadata
        if (metadata?.incomes) {
            return sale(metadata.terms, metadata.incomes)
        }
        return bargain(
            `${railroadShortName(action.railroadId)} offered $${action.price} for ${linkName(action.linkId)}`
        )
    }
    if (isCounterOffer(action)) {
        const terms = action.metadata?.terms
        if (!terms) return []
        const railroadId =
            context.counteredBy === SaleParty.Buyer ? terms.buyerRailroadId : terms.sellerRailroadId
        return bargain(`${railroadShortName(railroadId)} countered at $${action.price}`)
    }
    if (isAcceptOffer(action)) {
        const metadata = action.metadata
        return metadata ? sale(metadata.terms, metadata.incomes) : []
    }
    if (isDeclineOffer(action)) {
        const terms = action.metadata?.terms
        return terms ? bargain(`${railroadShortName(terms.sellerRailroadId)} declined`) : []
    }
    if (isWithdrawOffer(action)) {
        const terms = action.metadata?.terms
        return terms ? bargain(`${railroadShortName(terms.buyerRailroadId)} withdrew`) : []
    }
    if (isPayDividends(action)) {
        const metadata = action.metadata
        if (!metadata) return []
        const railroad = railroadShortName(action.railroadId)
        if (action.perShare === 0) {
            return plain(`${railroad} income $${metadata.income} · no dividend`)
        }
        const payouts = metadata.payouts
            .filter((payout) => payout.amount > 0)
            .map((payout) => `${name(payout.playerId)} $${payout.amount}`)
            .join(', ')
        return plain(
            `${railroad} income $${metadata.income} · $${action.perShare} a share: ${payouts}`
        )
    }
    if (isAwardBullMarketCard(action)) {
        const metadata = action.metadata
        if (!metadata) return []
        return [
            {
                text: `${name(metadata.holderId)} takes the Bull Market card ($${metadata.holderCash})`,
                style: LineStyle.Shaded
            }
        ]
    }
    if (isOfferBullShare(action)) {
        return plain(`${who} offered ${aShareOf(action.railroadId)}`)
    }
    if (isPassOffer(action)) {
        return plain(`${who} offered no share`)
    }
    if (isNoSale(action)) {
        const railroadId = action.metadata?.railroadId
        return railroadId
            ? plain(`No bid: the ${railroadShortName(railroadId)} share stays unsold`)
            : []
    }
    if (isEndRound(action)) {
        const round = action.metadata?.round
        return round === undefined ? [] : plain(`Round ${round} ends`)
    }
    if (isEndGame(action)) {
        const metadata = action.metadata
        if (!metadata) return []
        const over = plain(`Game over after round ${metadata.round}`)
        if (metadata.tiedPlayerIds.length < 2) return over
        const cash = metadata.cash.find((seat) => seat.playerId === metadata.winnerId)?.cash
        if (cash === undefined) return over
        const holdsCard = metadata.winnerId === metadata.bullMarketHolderId
        return [...over, ...plain(tiebreakLine(name(metadata.winnerId), cash, holdsCard))]
    }
    if (isCallGameAction(action)) {
        return plain('The game was called')
    }
    return []
}
