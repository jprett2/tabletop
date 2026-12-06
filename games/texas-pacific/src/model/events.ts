import { RailroadId } from '../components/railroads.js'
import { RANCHES_TAKEN_TO_OPEN_TEXAS_PACIFIC } from '../components/rules.js'
import { generalDividendsDue } from './economy.js'
import { endConditions, isEndCheckDue } from './endCheck.js'
import type { TexasPacificGameState } from './gameState.js'
import { isOpen } from './network.js'
import { ranchesTaken } from './ranches.js'

export enum TurnEvent {
    TexasPacificOpening = 'TexasPacificOpening',
    GeneralDividends = 'GeneralDividends',
    EndOfGame = 'EndOfGame'
}

type EventState = Pick<TexasPacificGameState, 'railroads' | 'ranchesOnMap' | 'decisions' | 'rounds'>

// The T&P opens right after the 6th Ranch marker is taken.
export function texasPacificOpeningDue(state: EventState): boolean {
    return (
        !isOpen(state, RailroadId.TP) && ranchesTaken(state) >= RANCHES_TAKEN_TO_OPEN_TEXAS_PACIFIC
    )
}

// Turn: after a Decision, the T&P opening, then General Dividends, then the end check, which
// runs only right after them (rulings: event order around the T&P opening; the end check).
export function nextTurnEvent(state: EventState): TurnEvent | undefined {
    if (texasPacificOpeningDue(state)) {
        return TurnEvent.TexasPacificOpening
    }
    if (generalDividendsDue(state.decisions)) {
        return TurnEvent.GeneralDividends
    }
    if (isEndCheckDue(state.rounds) && endConditions(state).length > 0) {
        return TurnEvent.EndOfGame
    }
    return undefined
}
