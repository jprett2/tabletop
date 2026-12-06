// A turn: choose an action, carry it out, then income, interest and an optional pay-off.
export enum MachineState {
    ChoosingAction = 'ChoosingAction',
    Building = 'Building',
    Purchasing = 'Purchasing',
    PayingOff = 'PayingOff',
    EndingTurn = 'EndingTurn',
    Ended = 'Ended'
}
