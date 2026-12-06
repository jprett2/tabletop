import { isCallGameAction, type GameAction } from '@tabletop/common'
import {
    ShareAuctionKind,
    isAwardShare,
    isBuildTrack,
    isChooseRanch,
    isChooseStock,
    isChooseTrack,
    isCompleteTrack,
    isEndGame,
    isEndTrack,
    isGoWest,
    isMapHex,
    isOpenTexasPacific,
    isPassBid,
    isPayGeneralDividends,
    isPlaceBid,
    mapHex,
    type DividendPayout,
    type HexId,
    type RailroadId
} from '@tabletop/texas-pacific'
import { RAILROAD_STYLE } from './railroadStyle.js'

export type NameOf = (playerId: string) => string

const AUCTION_KIND: Record<ShareAuctionKind, string> = {
    [ShareAuctionKind.Initial]: 'initial auction',
    [ShareAuctionKind.Stock]: 'Stock',
    [ShareAuctionKind.Opening]: 'opening auction'
}

export function short(railroadId: RailroadId): string {
    return RAILROAD_STYLE[railroadId].short
}

// The name a hex prints, for a city or the West; none for a plain hex or a ranch.
export function hexName(hexId: HexId): string | undefined {
    return isMapHex(hexId) ? mapHex(hexId).name : undefined
}

// "1st", "2nd", "3rd", "4th", "11th", "21st".
export function ordinal(count: number): string {
    const teen = count % 100 >= 11 && count % 100 <= 13
    const suffix = teen ? 'th' : (['th', 'st', 'nd', 'rd'][count % 10] ?? 'th')
    return `${count}${suffix}`
}

// "Dana +$9, Rhys +$4": each player's amounts summed, in the order they were paid.
export function paidTo(payouts: readonly { playerId: string; amount: number }[], nameOf: NameOf) {
    const totals = new Map<string, number>()
    for (const payout of payouts) {
        totals.set(payout.playerId, (totals.get(payout.playerId) ?? 0) + payout.amount)
    }
    return [...totals].map(([playerId, amount]) => `${nameOf(playerId)} +$${amount}`).join(', ')
}

export function wentWestLine(
    railroadId: RailroadId,
    perShare: number,
    payouts: readonly DividendPayout[],
    nameOf: NameOf
): string {
    return `${short(railroadId)} went West, $${perShare} a share: ${paidTo(payouts, nameOf)}`
}

// "Dana wins", "Ann and Imre share the win".
export function winnersLine(winnerIds: readonly string[], nameOf: NameOf): string {
    const names = winnerIds.map(nameOf)
    if (names.length <= 1) {
        return `${names[0] ?? 'Nobody'} wins`
    }
    return `${names.slice(0, -1).join(', ')} and ${names.at(-1)} share the win`
}

function builtCount(railroadId: RailroadId, built: readonly HexId[]): string {
    return built.length > 0
        ? `${short(railroadId)} ×${built.length}`
        : `${short(railroadId)} built nothing`
}

// One short line for an action, as History and the history view show it: figures and names
// only, never how a figure was reached.
export function describeAction(action: GameAction, nameOf: NameOf): string | undefined {
    const actor = action.playerId === undefined ? '' : nameOf(action.playerId)
    if (isPlaceBid(action)) {
        const railroad = action.metadata ? ` for ${short(action.metadata.railroadId)}` : ''
        return `${actor} bid $${action.amount}${railroad}`
    }
    if (isPassBid(action)) {
        const railroad = action.metadata ? ` on ${short(action.metadata.railroadId)}` : ''
        return `${actor} passed${railroad}`
    }
    if (isAwardShare(action)) {
        const sale = action.metadata?.sale
        if (!sale) return undefined
        const buyer = nameOf(sale.buyerId)
        const won =
            sale.price > 0
                ? `${buyer} won ${short(sale.railroadId)} for $${sale.price}`
                : `${buyer} took ${short(sale.railroadId)} free`
        return `${won} · ${AUCTION_KIND[sale.kind]}`
    }
    if (isChooseStock(action)) {
        return `${actor}: Stock · ${short(action.railroadId)} · bid $${action.amount}`
    }
    if (isChooseRanch(action)) {
        if (action.hexId === undefined) return `${actor}: Ranch · none taken`
        const taken = action.metadata ? ` the ${ordinal(action.metadata.ranchesTaken)}` : ' one'
        return `${actor}: Ranch · took${taken}`
    }
    if (isChooseTrack(action)) {
        return `${actor}: Track · ${action.railroadId ? short(action.railroadId) : 'none'}`
    }
    if (isBuildTrack(action)) {
        const meta = action.metadata
        if (!meta) return undefined
        const city = hexName(action.hexId)
        const where = city ? ` ${city}` : ''
        return `${short(meta.railroadId)} built${where} for $${meta.cost} · income $${meta.incomeAfter}`
    }
    if (isGoWest(action)) {
        const meta = action.metadata
        if (!meta) return undefined
        return wentWestLine(meta.railroadId, meta.perShare, meta.payouts, nameOf)
    }
    if (isEndTrack(action)) {
        const meta = action.metadata
        const what = meta ? ` · ${builtCount(meta.railroadId, meta.built)}` : ''
        return `${actor}: End track${what}`
    }
    if (isCompleteTrack(action)) {
        const meta = action.metadata
        return meta ? `Track ended · ${builtCount(meta.railroadId, meta.built)}` : 'Track ended'
    }
    if (isOpenTexasPacific(action)) {
        return 'T&P opens in Dallas'
    }
    if (isPayGeneralDividends(action)) {
        const meta = action.metadata
        return meta ? `General Dividends: ${paidTo(meta.payouts, nameOf)}` : 'General Dividends'
    }
    if (isEndGame(action)) {
        const meta = action.metadata
        return meta ? `Game over: ${winnersLine(meta.winnerIds, nameOf)}` : 'Game over'
    }
    if (isCallGameAction(action)) {
        return 'Game called'
    }
    return undefined
}
