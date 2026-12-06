import { ActionSource, isCallGameAction, type GameAction } from '@tabletop/common'
import {
    isAwardShare,
    isBuildTrack,
    isChooseRanch,
    isChooseTrack,
    isCompleteTrack,
    isEndGame,
    isEndTrack,
    isGoWest,
    isOpenTexasPacific,
    isPayGeneralDividends,
    type PayGeneralDividendsMetadata,
    type RailroadId
} from '@tabletop/texas-pacific'
import {
    describeAction,
    hexName,
    paidTo,
    short,
    winnersLine,
    wentWestLine,
    type NameOf
} from './describeAction.js'

// A plain line; an event the whole table shares (General Dividends, Go West, the T&P opening);
// or the game's end.
export type HistoryLineKind = 'plain' | 'event' | 'end'

export type HistoryLine = { key: string; text: string; kind: HistoryLineKind }

// One round, numbered as its General Dividends record it, oldest line first.
export type HistoryRound = { key: string; round: number; lines: HistoryLine[] }

// A Track Decision under way: its builds so far.
type OpenTrack = {
    key: string
    playerId: string
    railroadId: RailroadId
    builds: number
    spent: number
    cities: string[]
    incomeAfter: number | undefined
}

// "Rhys: Track · SP ×3 for $6 · Austin · income $10", or "Dana: Track · GHH built nothing".
function trackLine(track: OpenTrack, nameOf: NameOf): HistoryLine {
    const head = `${nameOf(track.playerId)}: Track · ${short(track.railroadId)}`
    if (track.builds === 0) {
        return { key: track.key, text: `${head} built nothing`, kind: 'plain' }
    }
    const parts = [`${head} ×${track.builds} for $${track.spent}`]
    if (track.cities.length > 0) parts.push(track.cities.join(', '))
    if (track.incomeAfter !== undefined) parts.push(`income $${track.incomeAfter}`)
    return { key: track.key, text: parts.join(' · '), kind: 'plain' }
}

// General Dividends in three lines: what each player's certificates paid, a share of each
// railroad, then the ranches.
function dividendLines(
    key: string,
    paid: PayGeneralDividendsMetadata,
    nameOf: NameOf
): HistoryLine[] {
    const lines: HistoryLine[] = [
        {
            key: `${key}-paid`,
            text: `General Dividends: ${paidTo(paid.payouts, nameOf)}`,
            kind: 'event'
        }
    ]
    if (paid.rates.length > 0) {
        const rates = paid.rates.map((rate) => `${short(rate.railroadId)} $${rate.perShare}`)
        lines.push({ key: `${key}-rates`, text: `A share: ${rates.join(' · ')}`, kind: 'event' })
    }
    if (paid.ranchIncome.length > 0) {
        lines.push({
            key: `${key}-ranches`,
            text: `Ranches: ${paidTo(paid.ranchIncome, nameOf)}`,
            kind: 'event'
        })
    }
    return lines
}

// Groups the actions, oldest first, into rounds of short lines. A round ends with its General
// Dividends, which carry its number; the round after the last General Dividends is one more, and
// the first, with the initial auctions, is 1. A Track Decision is one line; an auction is its
// result; bids, passes and the Stock offer that opened an auction add no line.
export function historyRounds(actions: readonly GameAction[], nameOf: NameOf): HistoryRound[] {
    const rounds: HistoryRound[] = []
    let lines: HistoryLine[] = []
    let track: OpenTrack | undefined
    let lastRound: number | undefined

    const closeTrack = () => {
        if (track) lines.push(trackLine(track, nameOf))
        track = undefined
    }

    for (const action of actions) {
        if (isPayGeneralDividends(action) && action.metadata) {
            closeTrack()
            lines.push(...dividendLines(action.id, action.metadata, nameOf))
            lastRound = action.metadata.round
            rounds.push({ key: action.id, round: lastRound, lines })
            lines = []
            continue
        }
        if (isEndGame(action) && action.metadata) {
            const text = winnersLine(action.metadata.winnerIds, nameOf)
            const ended = rounds.at(-1)
            if (lines.length === 0 && ended && lastRound !== undefined) {
                ended.lines.push({
                    key: action.id,
                    text: `Game over after round ${lastRound}: ${text}`,
                    kind: 'end'
                })
            } else {
                lines.push({ key: action.id, text: `Game over: ${text}`, kind: 'end' })
            }
            continue
        }
        if (isChooseTrack(action) && action.railroadId !== undefined && action.playerId) {
            closeTrack()
            track = {
                key: action.id,
                playerId: action.playerId,
                railroadId: action.railroadId,
                builds: 0,
                spent: 0,
                cities: [],
                incomeAfter: undefined
            }
            continue
        }
        if (isBuildTrack(action) && track && action.metadata) {
            track.builds += 1
            track.spent += action.metadata.cost
            track.incomeAfter = action.metadata.incomeAfter
            const city = hexName(action.hexId)
            if (city) track.cities.push(city)
            continue
        }
        if (isEndTrack(action) || isCompleteTrack(action)) {
            closeTrack()
            continue
        }
        if (isGoWest(action) && action.metadata) {
            closeTrack()
            const meta = action.metadata
            lines.push({
                key: action.id,
                text: wentWestLine(meta.railroadId, meta.perShare, meta.payouts, nameOf),
                kind: 'event'
            })
            continue
        }
        const shown =
            isAwardShare(action) ||
            isChooseRanch(action) ||
            isOpenTexasPacific(action) ||
            isCallGameAction(action) ||
            (isChooseTrack(action) && action.railroadId === undefined)
        const text = shown ? describeAction(action, nameOf) : undefined
        if (text !== undefined) {
            const kind = isOpenTexasPacific(action)
                ? 'event'
                : isCallGameAction(action)
                  ? 'end'
                  : 'plain'
            lines.push({ key: action.id, text, kind })
        }
    }
    closeTrack()
    if (lines.length > 0) {
        const round = (lastRound ?? 0) + 1
        rounds.push({ key: `round-${round}`, round, lines })
    }
    return rounds
}

// In the history view, the step behind the state on screen: the last player action shown.
export function viewedStep(actions: readonly GameAction[]): GameAction | undefined {
    return actions.findLast((action) => action.source === ActionSource.User)
}
