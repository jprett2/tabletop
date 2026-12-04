import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { coloradoBoard } from '../data/coloradoMap.js'
import { HexId } from '../data/hexes.js'
import { RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { trackWith } from '../rules/track.js'
import { ActionRound, roundNumber } from '../rules/round.js'
import { firstPlayerId } from '../rules/turnOrder.js'

export type ChooseFirstRailroadRefusal = 'not-first-player' | 'railroad-already-chosen'

export type ChooseFirstRailroadVerdict =
    { legal: true } | { legal: false; reason: ChooseFirstRailroadRefusal }

export type ChooseFirstRailroadMetadata = Type.Static<typeof ChooseFirstRailroadMetadata>
export const ChooseFirstRailroadMetadata = Type.Object({
    round: ActionRound,
    hexId: HexId
})

export type ChooseFirstRailroad = Type.Static<typeof ChooseFirstRailroad>
export const ChooseFirstRailroad = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.ChooseFirstRailroad),
            playerId: Type.String(),
            metadata: Type.Optional(ChooseFirstRailroadMetadata),
            railroadId: RailroadId
        })
    ])
)

export const ChooseFirstRailroadValidator = Compile(ChooseFirstRailroad)

export function isChooseFirstRailroad(action?: GameAction): action is ChooseFirstRailroad {
    return action?.type === ActionType.ChooseFirstRailroad
}

export class HydratedChooseFirstRailroad
    extends HydratableAction<typeof ChooseFirstRailroad>
    implements ChooseFirstRailroad
{
    declare type: ActionType.ChooseFirstRailroad
    declare playerId: string
    declare metadata?: ChooseFirstRailroadMetadata
    declare railroadId: RailroadId

    constructor(data: ChooseFirstRailroad) {
        super(data, ChooseFirstRailroadValidator)
    }

    // Setup: the First Player picks the colour group of the first railroad, any of the six, once
    // (rules-interpretations: First railroad).
    verdict(state: HydratedColoradoMidlandGameState): ChooseFirstRailroadVerdict {
        if (this.playerId !== firstPlayerId(state)) {
            return { legal: false, reason: 'not-first-player' }
        }
        if (state.railroads.length > 0) {
            return { legal: false, reason: 'railroad-already-chosen' }
        }
        return { legal: true }
    }

    // Setup: the first railroad's cube goes in Denver.
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`${this.railroadId} cannot be the first railroad: ${verdict.reason}`)
        }
        const hexId = coloradoBoard().cityHexId('denver')
        state.railroads = [{ id: this.railroadId, groups: [this.railroadId] }]
        state.track = trackWith(state.track, { hexId, railroadId: this.railroadId })
        this.metadata = { round: roundNumber(state), hexId }
    }
}
