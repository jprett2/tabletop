import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { BUILD_POINTS } from '../data/terrain.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { ActionRound, roundNumber } from '../rules/round.js'
import { turnPlayerId } from '../rules/turnOrder.js'

export type BuildMetadata = Type.Static<typeof BuildMetadata>
export const BuildMetadata = Type.Object({
    round: ActionRound
})

export type Build = Type.Static<typeof Build>
export const Build = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.Build),
            playerId: Type.String(),
            metadata: Type.Optional(BuildMetadata)
        })
    ])
)

export const BuildValidator = Compile(Build)

export function isBuild(action?: GameAction): action is Build {
    return action?.type === ActionType.Build
}

export class HydratedBuild extends HydratableAction<typeof Build> implements Build {
    declare type: ActionType.Build
    declare playerId: string
    declare metadata?: BuildMetadata

    constructor(data: Build) {
        super(data, BuildValidator)
    }

    // Build is open to the turn player whatever the board, even with no legal placement
    // (rules-interpretations: Always one action).
    isAllowed(state: HydratedColoradoMidlandGameState): boolean {
        return this.playerId === turnPlayerId(state)
    }

    // Build Railroad Track: the player has five points to spend.
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        assert(this.isAllowed(state), `It is not ${this.playerId}'s turn`)
        state.building = { pointsLeft: BUILD_POINTS }
        this.metadata = { round: roundNumber(state) }
    }
}
