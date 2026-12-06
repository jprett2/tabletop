import type { HydratedAction, MachineStateHandler } from '@tabletop/common'
import type { MachineState } from '../definition/states.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'

// Holds a machine state's place until its actions exist: it offers and accepts nothing.
export class PlaceholderStateHandler implements MachineStateHandler<
    HydratedAction,
    HydratedIberianRailwaysGameState
> {
    constructor(private readonly machineState: MachineState) {}

    isValidAction(): boolean {
        return false
    }

    validActionsForPlayer(): string[] {
        return []
    }

    enter(): void {}

    onAction(action: HydratedAction): string {
        throw new Error(`${this.machineState} takes no ${action.type} action yet`)
    }
}
