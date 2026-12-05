import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { boardMap } from '../data/boardMaps.js'
import { RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedSncfGameState } from '../model/gameState.js'
import { buildableRailroads } from '../rules/placement.js'
import { isTurnStepOf, RoundNumber, TurnNumber, turnStamp } from '../rules/turn.js'

// What history shows of the pick: the turn and round, and the railroad picked.
export type ChooseBuildMetadata = Type.Static<typeof ChooseBuildMetadata>
export const ChooseBuildMetadata = Type.Object({
    turn: TurnNumber,
    round: RoundNumber,
    railroadId: RailroadId
})

export type ChooseBuild = Type.Static<typeof ChooseBuild>
export const ChooseBuild = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.ChooseBuild),
            playerId: Type.String(),
            railroadId: RailroadId,
            metadata: Type.Optional(ChooseBuildMetadata)
        })
    ])
)

export const ChooseBuildValidator = Compile(ChooseBuild)

export function isChooseBuild(action?: GameAction): action is ChooseBuild {
    return action?.type === ActionType.ChooseBuild
}

export class HydratedChooseBuild
    extends HydratableAction<typeof ChooseBuild>
    implements ChooseBuild
{
    declare type: ActionType.ChooseBuild
    declare playerId: string
    declare railroadId: RailroadId
    declare metadata?: ChooseBuildMetadata

    constructor(data: ChooseBuild) {
        super(data, ChooseBuildValidator)
    }

    // Build Railroad Track: any seat may build any railroad, holding a share of it or not, but only
    // one that can place a track (rules-interpretations: Connection, Picking a railroad).
    isLegal(state: HydratedSncfGameState): boolean {
        return (
            isTurnStepOf(state, this.playerId, MachineState.ChoosingAction) &&
            buildableRailroads(boardMap(state.mapId), state).includes(this.railroadId)
        )
    }

    // Build Railroad Track: the picked railroad opens the build, no track placed yet.
    apply(state: HydratedSncfGameState, _context?: MachineContext) {
        assert(this.isLegal(state), `${this.railroadId} cannot be built now`)
        state.building = { railroadId: this.railroadId, placed: 0 }
        this.metadata = { ...turnStamp(state), railroadId: this.railroadId }
    }

    // Build Railroad Track: at the turn's start, some railroad can place a track
    // (rules-interpretations: Picking a railroad).
    static canChoose(state: HydratedSncfGameState, playerId: string): boolean {
        return (
            isTurnStepOf(state, playerId, MachineState.ChoosingAction) &&
            buildableRailroads(boardMap(state.mapId), state).length > 0
        )
    }
}
