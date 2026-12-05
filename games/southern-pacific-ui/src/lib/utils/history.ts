import { ActionSource, type GameAction } from '@tabletop/common'
import {
    SaleParty,
    isAwardBullMarketCard,
    isAwardShare,
    isBuildTrack,
    isCounterOffer,
    isEndRound,
    isFinishTrack,
    isNoSale,
    isOfferBullShare,
    isOfferPurchase,
    isPassBid,
    isPlaceBid
} from '@tabletop/southern-pacific'
import { LineStyle, describeAction, type DescribedLine } from './describeAction.js'

export type HistoryLine = DescribedLine & { key: string; actionId: string }

// A round of the history: its lines oldest first, those from the Bull Market under their own
// heading, and the counts its folded line reads. Round 0 is the setup: the draw for the first
// auction and the initial auctions.
export type HistoryRound = {
    round: number
    lines: HistoryLine[]
    bullMarket: HistoryLine[]
    linksBuilt: number
    sharesSold: number
}

// The round an action belongs to, as the engine recorded it on the action.
function roundOf(action: GameAction): number | undefined {
    const metadata: unknown = 'metadata' in action ? action.metadata : undefined
    if (typeof metadata === 'object' && metadata !== null && 'round' in metadata) {
        const round = metadata.round
        return typeof round === 'number' ? round : undefined
    }
    return undefined
}

// Lines the history leaves out: each bid and pass of an open auction (its award says who won it
// and for how much), the end of building, and the end of a round (the next heading shows it).
// A Bull Market auction goes once around, so its bids and passes stay.
function quiet(action: GameAction, inBullMarketAuction: boolean): boolean {
    if (isPlaceBid(action) || isPassBid(action)) {
        return !inBullMarketAuction
    }
    return isFinishTrack(action) || isEndRound(action)
}

// Groups the actions by the round each records, newest round first; within a round the lines run
// oldest first, the Bull Market's after its heading.
export function historyRounds(
    actions: readonly GameAction[],
    {
        name,
        startPlayerId
    }: { name: (playerId: string) => string; startPlayerId: string | undefined }
): HistoryRound[] {
    const rounds = new Map<number, HistoryRound>()
    const roundFor = (round: number): HistoryRound => {
        let entry = rounds.get(round)
        if (!entry) {
            entry = { round, lines: [], bullMarket: [], linksBuilt: 0, sharesSold: 0 }
            rounds.set(round, entry)
        }
        return entry
    }
    if (startPlayerId) {
        roundFor(0).lines.push({
            key: 'draw',
            actionId: '',
            text: `${name(startPlayerId)} drawn to open the first auction`,
            style: LineStyle.Plain
        })
    }
    let awaiting = SaleParty.Seller
    let inBullMarket = false
    let inBullMarketAuction = false
    let lastRound = 0
    for (const action of actions) {
        const round = roundOf(action) ?? lastRound
        if (round !== lastRound) {
            inBullMarket = false
            lastRound = round
        }
        if (isAwardBullMarketCard(action)) {
            inBullMarket = true
        }
        if (isOfferBullShare(action)) {
            inBullMarketAuction = true
        }
        let counteredBy: SaleParty | undefined
        if (isOfferPurchase(action)) {
            awaiting = SaleParty.Seller
        } else if (isCounterOffer(action)) {
            counteredBy = awaiting
            awaiting = awaiting === SaleParty.Seller ? SaleParty.Buyer : SaleParty.Seller
        }
        const entry = roundFor(round)
        if (isBuildTrack(action)) entry.linksBuilt += 1
        if (isAwardShare(action)) entry.sharesSold += 1
        if (!quiet(action, inBullMarketAuction)) {
            const lines = describeAction(action, { name, counteredBy }).map((line, index) => ({
                ...line,
                key: `${action.id}-${index}`,
                actionId: action.id
            }))
            if (inBullMarket) {
                entry.bullMarket.push(...lines)
            } else {
                entry.lines.push(...lines)
            }
        }
        if (isAwardShare(action) || isNoSale(action)) {
            inBullMarketAuction = false
        }
    }
    return [...rounds.values()].toSorted((a, b) => b.round - a.round)
}

// A folded round's one line: "6 links built · 4 shares sold".
export function roundSummary(round: HistoryRound): string {
    const links = `${round.linksBuilt} ${round.linksBuilt === 1 ? 'link' : 'links'} built`
    const shares = `${round.sharesSold} ${round.sharesSold === 1 ? 'share' : 'shares'} sold`
    return `${links} · ${shares}`
}

export function roundHeading(round: number): string {
    return round === 0 ? 'SETUP' : `ROUND ${round}`
}

// History View stops on players' actions, so the state on show is the last player action's,
// with the actions the engine took after it.
export function viewedStep(actions: readonly GameAction[]): GameAction[] {
    const shown = actions.findLastIndex((action) => action.source === ActionSource.User)
    return shown < 0 ? [] : actions.slice(shown)
}
