// A turn: choose an action, carry it out, then income, interest and an optional pay-off. Once a
// turn ends the game, the awards are scored.
export enum MachineState {
    ChoosingAction = 'ChoosingAction',
    Building = 'Building',
    Purchasing = 'Purchasing',
    CollectingIncome = 'CollectingIncome',
    PayingInterest = 'PayingInterest',
    PayingOff = 'PayingOff',
    EndingTurn = 'EndingTurn',
    EndingGame = 'EndingGame',
    Ended = 'Ended'
}
