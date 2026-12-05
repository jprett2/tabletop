// The turn: Build Railroad Track or Sell and Buy Stock (Germany adds Start a Railroad), chosen in
// ChoosingAction; Building places one track at a time; Buying follows a sale.
export enum MachineState {
    ChoosingAction = 'ChoosingAction',
    Building = 'Building',
    Buying = 'Buying',
    EndOfGame = 'EndOfGame'
}
