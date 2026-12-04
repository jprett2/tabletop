import {
    GameAction,
    HydratableAction,
    MachineContext,
    assert,
    assertExists
} from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { coloradoBoard } from '../data/coloradoMap.js'
import { ActionType } from '../definition/actions.js'
import { EndTrigger, type HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { buildIsOver, isBuildingTurnOf } from '../rules/buildingTurn.js'
import { withEndTriggers } from '../rules/endOfGame.js'
import { ActionRound, roundNumber } from '../rules/round.js'

export type FinishBuildMetadata = Type.Static<typeof FinishBuildMetadata>
export const FinishBuildMetadata = Type.Object({
    round: ActionRound,
    pointsLeft: Type.Integer({ minimum: 0 }),
    triggersMet: Type.Array(EndTrigger)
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

// A Build ends by itself once it is over, as it opens or after a placement. The Building state's
// entry calls this.
export function scheduleFinishBuild(
    context: MachineContext<HydratedColoradoMidlandGameState>,
    playerId: string
) {
    if (buildIsOver(coloradoBoard(), context.gameState)) {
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

    // Build Railroad Track: points left unspent end the game at the end of the round
    // (rules-interpretations: Placement by placement; End check).
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        assert(isBuildingTurnOf(state, this.playerId), `${this.playerId} has no Build open`)
        assert(buildIsOver(coloradoBoard(), state), 'A placement still fits, so the Build goes on')
        assertExists(state.building, 'No Build is open')
        const { pointsLeft } = state.building
        const triggersMet: EndTrigger[] = pointsLeft > 0 ? ['could-not-spend'] : []
        state.endTriggers = withEndTriggers(state.endTriggers, triggersMet)
        state.building = undefined
        this.metadata = { round: roundNumber(state), pointsLeft, triggersMet }
    }
}
