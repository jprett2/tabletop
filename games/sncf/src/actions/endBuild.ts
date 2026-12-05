import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedSncfGameState } from '../model/gameState.js'
import { closeBuildingTurn, isBuildingTurnOf } from '../rules/buildingTurn.js'
import { RoundNumber, TurnNumber, turnStamp } from '../rules/turn.js'

// What history shows of a build the seat ended: the turn and round, the railroad and the track it
// placed.
export type EndBuildMetadata = Type.Static<typeof EndBuildMetadata>
export const EndBuildMetadata = Type.Object({
    turn: TurnNumber,
    round: RoundNumber,
    railroadId: RailroadId,
    placed: Type.Integer({ minimum: 1 })
})

export type EndBuild = Type.Static<typeof EndBuild>
export const EndBuild = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.EndBuild),
            playerId: Type.String(),
            metadata: Type.Optional(EndBuildMetadata)
        })
    ])
)

export const EndBuildValidator = Compile(EndBuild)

export function isEndBuild(action?: GameAction): action is EndBuild {
    return action?.type === ActionType.EndBuild
}

export class HydratedEndBuild extends HydratableAction<typeof EndBuild> implements EndBuild {
    declare type: ActionType.EndBuild
    declare playerId: string
    declare metadata?: EndBuildMetadata

    constructor(data: EndBuild) {
        super(data, EndBuildValidator)
    }

    // Build Railroad Track: the seat ends the build after one track or more; the turn is then over.
    apply(state: HydratedSncfGameState, _context?: MachineContext) {
        assert(
            HydratedEndBuild.canEnd(state, this.playerId),
            'A build ends only after its first track'
        )
        this.metadata = { ...turnStamp(state), ...closeBuildingTurn(state) }
    }

    // Build Railroad Track: the railroad builds one to five track, so its build may end after the
    // first (rules-interpretations: One track an action).
    static canEnd(state: HydratedSncfGameState, playerId: string): boolean {
        return (
            isBuildingTurnOf(state, playerId) &&
            state.building !== undefined &&
            state.building.placed >= 1
        )
    }
}
