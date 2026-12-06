import type { GameAction } from '@tabletop/common'
import {
    IBERIAN_MAP,
    isBuildNothing,
    isBuildTrack,
    isBuyNothing,
    isChooseAction,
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
} from '@tabletop/iberian-railways'
import { ACTION_LABEL, counted, money, winnerLine } from './wording.js'

// A seat's name as the table shows it.
export type Namer = (playerId: string) => string

// Who holds a card, from the purchases made before the action read.
export type CardHolderOf = (cardId: CardId) => string | undefined

function cardCity(cardId: CardId): string {
    const card = businessInterest(cardId)
    return IBERIAN_MAP.nameOf(card.hexId) ?? cardId
}

// The cities a build reached, as the board names them, in the order built.
function placesBuilt(hexIds: readonly HexId[]): string[] {
    return hexIds.flatMap((hexId) => {
        const name = IBERIAN_MAP.nameOf(hexId)
        return name ? [name] : []
    })
}

// What one action did, in parts that its history line joins with " · ". It says what happened,
// from the action's input and metadata alone, never why the rules allow it. An action that adds
// nothing a reader needs (keeping one's loans, an ordinary end of turn) has no parts.
export function describeAction(action: GameAction, name: Namer): string[] {
    if (isChooseAction(action)) {
        return [`${name(action.playerId)} chose ${ACTION_LABEL[action.space]}`]
    }
    if (isBuildTrack(action)) {
        const parts = [`${name(action.playerId)} built ${action.hexes.length}`]
        parts.push(money(action.metadata?.price ?? 0))
        const loans = action.metadata?.loansTaken ?? 0
        if (loans > 0) {
            parts.push(counted(loans, 'loan'))
        }
        const places = placesBuilt(action.hexes)
        if (places.length > 0) {
            parts.push(`reached ${places.join(', ')}`)
        }
        const gained = action.metadata?.incomeGained ?? 0
        if (gained > 0) {
            parts.push(`income +${money(gained)}`)
        }
        return parts
    }
    if (isBuildNothing(action)) {
        return [`${name(action.playerId)} built nothing`]
    }
    if (isBuyNothing(action)) {
        return [`${name(action.playerId)} bought nothing`]
    }
    if (isPurchaseInterest(action)) {
        const parts = [
            `${name(action.playerId)} bought ${cardCity(action.cardId)}`,
            money(action.metadata?.price ?? businessInterest(action.cardId).value)
        ]
        const loans = action.metadata?.loansTaken ?? 0
        if (loans > 0) {
            parts.push(counted(loans, 'loan'))
        }
        const gained = action.metadata?.incomeGained ?? 0
        if (gained > 0) {
            parts.push(`income +${money(gained)}`)
        }
        return parts
    }
    if (isCollectIncome(action)) {
        return [`${name(action.playerId)}: income ${money(action.metadata?.amount ?? 0)}`]
    }
    if (isPayInterest(action)) {
        const parts = [`interest ${money(action.metadata?.interest ?? 0)}`]
        const taken = action.metadata?.loansTaken ?? 0
        if (taken > 0) {
            parts.push(counted(taken, 'loan'))
        }
        const forgiven = action.metadata?.unpaid ?? 0
        if (forgiven > 0) {
            parts.push(`${money(forgiven)} forgiven`)
        }
        return parts
    }
    if (isPayOffLoan(action)) {
        return [`${name(action.playerId)} paid off a loan`]
    }
    if (isKeepLoans(action)) {
        return []
    }
    if (isEndTurn(action)) {
        return action.metadata?.removed ? [`${name(action.playerId)} is out`] : []
    }
    if (isEndGame(action)) {
        const winners = (action.metadata?.winningPlayerIds ?? []).map(name)
        return winners.length > 0 ? [winnerLine(winners)] : []
    }
    return []
}

// The cards a build or a purchase turned face down, each as its own history line: a card that
// paid its holder, and one that is lost.
export function cardsTurned(action: GameAction, name: Namer, holderOf: CardHolderOf): string[] {
    const owner = (cardId: CardId) => {
        const holder = holderOf(cardId)
        return holder ? `${name(holder)}'s` : 'The'
    }
    if (isBuildTrack(action) && action.metadata) {
        return [
            ...action.metadata.income.cards.map(
                (card) =>
                    `${name(action.playerId)}'s ${cardCity(card.cardId)} card paid +${money(card.amount)}`
            ),
            ...action.metadata.cardsVoided.map(
                (cardId) => `${owner(cardId)} ${cardCity(cardId)} card is lost`
            )
        ]
    }
    if (isPurchaseInterest(action) && action.metadata?.dead) {
        return [`${name(action.playerId)}'s ${cardCity(action.cardId)} card is lost`]
    }
    return []
}
