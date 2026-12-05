import {
    GameAction,
    HydratableAction,
    MachineContext,
    assert,
    assertExists
} from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { boardMap } from '../data/boardMaps.js'
import { RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedSncfGameState } from '../model/gameState.js'
import {
    buildingTurnEnd,
    closeBuildingTurn,
    FinishBuildReason,
    isBuildingTurnOf
} from '../rules/buildingTurn.js'
import { RoundNumber, TurnNumber, turnStamp } from '../rules/turn.js'

// What history shows of a build that finished by itself: the turn and round, the railroad, why it
// finished and the track it placed.
export type FinishBuildMetadata = Type.Static<typeof FinishBuildMetadata>
export const FinishBuildMetadata = Type.Object({
    turn: TurnNumber,
    round: RoundNumber,
    railroadId: RailroadId,
    reason: FinishBuildReason,
    placed: Type.Integer({ minimum: 1 })
})

export type FinishBuild = Type.Static<typeof FinishBuild>
export const FinishBuild = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.FinishBuild),
            playerId: Type.String(),
            metadata: Type.Optional(FinishBuildMetadata)
        })
    ])
)

export const FinishBuildValidator = Compile(FinishBuild)

export function isFinishBuild(action?: GameAction): action is FinishBuild {
    return action?.type === ActionType.FinishBuild
}

// Build Railroad Track: once the railroad can place no more track, at five, with an empty box or
// with no hex left to enter, its build ends by itself. The Building state's entry calls this.
export function scheduleFinishBuild(
    context: MachineContext<HydratedSncfGameState>,
    playerId: string
): void {
    const state = context.gameState
    if (
        isBuildingTurnOf(state, playerId) &&
        state.building !== undefined &&
        buildingTurnEnd(boardMap(state.mapId), state, state.building) !== undefined
    ) {
        context.addSystemAction(FinishBuild, { playerId })
    }
}

export class HydratedFinishBuild
    extends HydratableAction<typeof FinishBuild>
    implements FinishBuild
{
    declare type: ActionType.FinishBuild
    declare playerId: string
    declare metadata?: FinishBuildMetadata

    constructor(data: FinishBuild) {
        super(data, FinishBuildValidator)
    }

    // Build Railroad Track: the build ends by itself, recording why (rules-interpretations: One
    // track an action).
    apply(state: HydratedSncfGameState, _context?: MachineContext) {
        assert(isBuildingTurnOf(state, this.playerId), 'It is not this seat’s building turn')
        assertExists(state.building, 'No building turn is open')
        const reason = buildingTurnEnd(boardMap(state.mapId), state, state.building)
        assertExists(reason, 'The railroad can still place a track, so its build goes on')
        this.metadata = { ...turnStamp(state), ...closeBuildingTurn(state), reason }
    }
}
