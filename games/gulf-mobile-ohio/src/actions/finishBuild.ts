import { GameAction, HydratableAction, MachineContext, assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RailroadId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import { BuildKind, type HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { finishRefusal, treasuryOf, type FinishRefusal } from '../rules/build.js'
import { ActionTurn, turnNumber } from '../rules/turns.js'

export type FinishBuildRefusal = 'not-building' | 'not-the-builder' | FinishRefusal

export type FinishBuildVerdict = { legal: true } | { legal: false; reason: FinishBuildRefusal }

export type FinishBuildMetadata = Type.Static<typeof FinishBuildMetadata>
export const FinishBuildMetadata = Type.Object({
    turn: ActionTurn,
    kind: BuildKind,
    railroadId: RailroadId,
    // The treasury left unspent, back to the bank; none for a presidential build.
    returned: Type.Integer({ minimum: 0 }),
    // After a Common share's build, the space the Common Share Sale marker moved to.
    saleMarker: Type.Optional(Type.Integer({ minimum: 1, maximum: 2 }))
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

// The builder's choice to stop; the game's own once the money left cannot pay for a cube.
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

    verdict(state: HydratedGulfMobileOhioGameState): FinishBuildVerdict {
        const building = state.building
        if (building === undefined) {
            return { legal: false, reason: 'not-building' }
        }
        if (building.playerId !== this.playerId) {
            return { legal: false, reason: 'not-the-builder' }
        }
        const refusal = finishRefusal(state, building)
        return refusal === undefined ? { legal: true } : { legal: false, reason: refusal }
    }

    // Building: treasury money left over goes back to the bank (rules-interpretations: Who pays
    // for a cube). A Common share's build moves the Common Share Sale marker on one space
    // (rules-interpretations: The Common Share Sale marker).
    apply(state: HydratedGulfMobileOhioGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`The build cannot be finished: ${verdict.reason}`)
        }
        const building = state.building
        assertExists(building, 'No build is in progress')
        const returned = building.kind === 'presidential' ? 0 : treasuryOf(building)
        state.building = undefined
        this.metadata = {
            turn: turnNumber(state),
            kind: building.kind,
            railroadId: building.railroadId,
            returned
        }
        if (building.kind === 'common') {
            state.saleMarker += 1
            this.metadata.saleMarker = state.saleMarker
        }
    }
}
