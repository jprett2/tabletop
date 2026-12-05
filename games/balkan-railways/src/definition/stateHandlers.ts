import type { HydratedAction, MachineStateHandler } from '@tabletop/common'
import type { HydratedBalkanRailwaysGameState } from '../model/gameState.js'
import { BuildingStateHandler } from '../stateHandlers/building.js'
import { ChoosingActionStateHandler } from '../stateHandlers/choosingAction.js'
import { ChoosingOrientExpressRouteStateHandler } from '../stateHandlers/choosingOrientExpressRoute.js'
import { CollectingIncomeStateHandler } from '../stateHandlers/collectingIncome.js'
import { EndedStateHandler } from '../stateHandlers/ended.js'
import { EndingGameStateHandler } from '../stateHandlers/endingGame.js'
import { EndingTurnStateHandler } from '../stateHandlers/endingTurn.js'
import { PayingInterestStateHandler } from '../stateHandlers/payingInterest.js'
import { PayingOffStateHandler } from '../stateHandlers/payingOff.js'

import { PurchasingStateHandler } from '../stateHandlers/purchasing.js'
import { MachineState } from './states.js'

export const BalkanRailwaysStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedBalkanRailwaysGameState>
> = {
    [MachineState.ChoosingAction]: new ChoosingActionStateHandler(),
    [MachineState.Building]: new BuildingStateHandler(),
    [MachineState.Purchasing]: new PurchasingStateHandler(),
    [MachineState.ChoosingOrientExpressRoute]: new ChoosingOrientExpressRouteStateHandler(),
    [MachineState.CollectingIncome]: new CollectingIncomeStateHandler(),
    [MachineState.PayingInterest]: new PayingInterestStateHandler(),
    [MachineState.PayingOff]: new PayingOffStateHandler(),
    [MachineState.EndingTurn]: new EndingTurnStateHandler(),
    [MachineState.EndingGame]: new EndingGameStateHandler(),
    [MachineState.Ended]: new EndedStateHandler()
}
