import type { GameAction } from '@tabletop/common'
import {
    BALKAN_MAP,
    isBuildNothing,
    isBuildTrack,
    isBuyNothing,
    isChooseAction,
    isChooseOrientExpressRoute,
    isCollectIncome,
    isEndGame,
    isEndTurn,
    isKeepLoans,
    isPayInterest,
    isPayOffLoan,
    isPurchaseInterest,
    businessInterest,
    type CardId,
    type HexId
} from '@tabletop/balkan-railways'
import {
    ACTION_LABEL,
    cardButton,
    loanForgivenLine,
    money,
    routeGain,
    winnerLine
} from './wording.js'

// A seat's name as the table shows it.
export type Namer = (playerId: string) => string

function counted(count: number, word: string): string {
    return `${count} ${word}${count === 1 ? '' : 's'}`
}

function cardText(cardId: CardId): string {
    const card = businessInterest(cardId)
    return cardButton(BALKAN_MAP.nameOf(card.hexId) ?? cardId, card.value)
}

// The cities a build reached, as the board names them, in the order built.
function placesBuilt(hexIds: readonly HexId[]): string[] {
    return hexIds.flatMap((hexId) => {
        const name = BALKAN_MAP.nameOf(hexId)
        return name ? [name] : []
    })
}

// What one action did, in parts that its history line joins with " · ". It says what happened,
// from the action's input and metadata alone, never why the rules allow it. An action that adds
// nothing a reader needs (keeping one's loans, an ordinary end of turn) has no parts.
export function describeAction(action: GameAction, name: Namer): string[] {
    if (isChooseAction(action)) {
        return [name(action.playerId), ACTION_LABEL[action.space]]
    }
    if (isBuildTrack(action)) {
        const built = `${counted(action.hexes.length, 'cube')} ${money(action.metadata?.price ?? 0)}`
        const places = placesBuilt(action.hexes)
        return places.length > 0 ? [built, places.join(', ')] : [built]
    }
    if (isBuildNothing(action) || isBuyNothing(action)) {
        return ['nothing']
    }
    if (isPurchaseInterest(action)) {
        return [cardText(action.cardId)]
    }
    if (isChooseOrientExpressRoute(action)) {
        const chain = action.route.map((railway) => name(railway.playerId)).join(' → ')
        const parts = [`Orient Express: ${chain}`]
        const gains = action.metadata?.gains ?? []
        if (gains.length > 0) {
            parts.push(
                gains.map((gain) => routeGain(name(gain.playerId), gain.incomeGained)).join(', ')
            )
        }
        if (action.metadata?.loanForgiven) {
            parts.push(loanForgivenLine(name(action.playerId)))
        }
        return parts
    }
    if (isCollectIncome(action)) {
        return [`Income ${money(action.metadata?.amount ?? 0)}`]
    }
    if (isPayInterest(action)) {
        const parts = [`interest ${money(action.metadata?.interest ?? 0)}`]
        const taken = action.metadata?.loansTaken ?? 0
        if (taken > 0) {
            parts.push(`${counted(taken, 'loan')} taken`)
        }
        return parts
    }
    if (isPayOffLoan(action)) {
        return ['paid off a loan']
    }
    if (isKeepLoans(action)) {
        return []
    }
    if (isEndTurn(action)) {
        const parts: string[] = []
        if (action.metadata?.removed) {
            parts.push(`${name(action.playerId)} is out`)
        }
        if (action.metadata?.buildLimitRaised) {
            parts.push(`Build limit ${action.metadata.buildLimit}`)
        }
        return parts
    }
    if (isEndGame(action)) {
        const winners = (action.metadata?.winningPlayerIds ?? []).map(name)
        return winners.length > 0 ? ['Game over', winnerLine(winners)] : ['Game over']
    }
    return []
}

// The cards a build or a purchase turned face down, each as its own history line: a card that
// paid its holder, and one that went void.
export function cardsTurned(action: GameAction): string[] {
    if (isBuildTrack(action) && action.metadata) {
        return [
            ...action.metadata.income.cards.map((card) => `${cardText(card.cardId)} · paid`),
            ...action.metadata.cardsVoided.map((cardId) => `${cardText(cardId)} · void`)
        ]
    }
    if (isPurchaseInterest(action) && action.metadata?.redeemed) {
        return [`${cardText(action.cardId)} · paid`]
    }
    return []
}
