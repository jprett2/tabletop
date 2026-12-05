import { GameAction, HydratableAction, MachineContext, assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { coloradoBoard } from '../data/coloradoMap.js'
import { ActionType } from '../definition/actions.js'
import { EndTrigger, type HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { buildIsOver, isBuildingTurnOf } from '../rules/buildingTurn.js'
import { withEndTriggers } from '../rules/endOfGame.js'
import { ActionRound, roundNumber } from '../rules/round.js'

export type FinishBuildRefusal = 'not-building' | 'placement-fits'

export type FinishBuildVerdict = { legal: true } | { legal: false; reason: FinishBuildRefusal }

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

// A Build ends by itself at 0 points, as it opens or after a placement; with points left and no
// placement fitting, the builder finishes it, so they may undo first (rules-interpretations:
// Placement by placement). The Building state's entry calls this.
export function scheduleFinishBuild(
    context: MachineContext<HydratedColoradoMidlandGameState>,
    playerId: string
) {
    const state = context.gameState
    if (state.building?.pointsLeft === 0 && buildIsOver(coloradoBoard(), state)) {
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

    // Build Railroad Track: only the builder's own Build is finished, and only once no placement
    // fits (rules-interpretations: Placement by placement).
    verdict(state: HydratedColoradoMidlandGameState): FinishBuildVerdict {
        if (!isBuildingTurnOf(state, this.playerId)) {
            return { legal: false, reason: 'not-building' }
        }
        if (!buildIsOver(coloradoBoard(), state)) {
            return { legal: false, reason: 'placement-fits' }
        }
        return { legal: true }
    }

    // Build Railroad Track: points left unspent end the game at the end of the round
    // (rules-interpretations: Points left unspent).
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`The Build cannot be finished: ${verdict.reason}`)
        }
        assertExists(state.building, 'No Build is open')
        const { pointsLeft } = state.building
        const triggersMet: EndTrigger[] = pointsLeft > 0 ? ['could-not-spend'] : []
        state.endTriggers = withEndTriggers(state.endTriggers, triggersMet)
        state.building = undefined
        this.metadata = { round: roundNumber(state), pointsLeft, triggersMet }
    }
}
