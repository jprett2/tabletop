// A turn: choose an action, carry it out, then income, interest and an optional pay-off. A
// build that first joins Trieste to Istanbul has its builder pick the Orient Express route
// before the income step. Once a turn ends the game, the awards are scored.
export enum MachineState {
    ChoosingAction = 'ChoosingAction',
    Building = 'Building',
    Purchasing = 'Purchasing',
    ChoosingOrientExpressRoute = 'ChoosingOrientExpressRoute',
    CollectingIncome = 'CollectingIncome',
    PayingInterest = 'PayingInterest',
    PayingOff = 'PayingOff',
    EndingTurn = 'EndingTurn',
    EndingGame = 'EndingGame',
    Ended = 'Ended'
}
