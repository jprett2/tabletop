import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { coloradoBoard } from '../data/coloradoMap.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { endTriggersAtRoundEnd } from '../rules/endOfGame.js'
import { ActionRound, roundNumber } from '../rules/round.js'
import { firstPlayerId } from '../rules/turnOrder.js'

export type EndRoundMetadata = Type.Static<typeof EndRoundMetadata>
export const EndRoundMetadata = Type.Object({
    // The round that ended.
    round: ActionRound,
    // Who holds the Locomotive for the next round.
    firstPlayerId: Type.String()
})

export type EndRound = Type.Static<typeof EndRound>
export const EndRound = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.EndRound),
            metadata: Type.Optional(EndRoundMetadata)
        })
    ])
)

export const EndRoundValidator = Compile(EndRound)

export function isEndRound(action?: GameAction): action is EndRound {
    return action?.type === ActionType.EndRound
}

export class HydratedEndRound extends HydratableAction<typeof EndRound> implements EndRound {
    declare type: ActionType.EndRound
    declare metadata?: EndRoundMetadata

    constructor(data: EndRound) {
        super(data, EndRoundValidator)
    }

    // Advance Locomotive: when no end condition holds, the Locomotive passes to the next player
    // clockwise, who is First Player for the next round (rules-interpretations: Locomotive). The
    // round's refills and end conditions go with it.
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        assert(
            endTriggersAtRoundEnd(coloradoBoard(), state).length === 0,
            'An end condition holds, so the game ends instead'
        )
        const round = roundNumber(state)
        const turnManager = state.turnManager
        turnManager.newFirstPlayer(turnManager.nextPlayer(firstPlayerId(state)))
        state.roundManager.endRound(state.actionCount)
        state.roundManager.startRound(state.actionCount + 1)
        state.replacementOrder = []
        state.endTriggers = []
        this.metadata = { round, firstPlayerId: firstPlayerId(state) }
    }
}
