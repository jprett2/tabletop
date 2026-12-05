import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ActionType } from '../definition/actions.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { ActionTurn, turnNumber, turnPlayerId } from '../rules/turns.js'

export type PassRefusal = 'not-your-turn' | 'first-charter-forced'

export type PassVerdict = { legal: true } | { legal: false; reason: PassRefusal }

export type PassMetadata = Type.Static<typeof PassMetadata>
export const PassMetadata = Type.Object({
    turn: ActionTurn
})

export type Pass = Type.Static<typeof Pass>
export const Pass = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.Pass),
            playerId: Type.String(),
            metadata: Type.Optional(PassMetadata)
        })
    ])
)

export const PassValidator = Compile(Pass)

export function isPass(action?: GameAction): action is Pass {
    return action?.type === ActionType.Pass
}

export class HydratedPass extends HydratableAction<typeof Pass> implements Pass {
    declare type: ActionType.Pass
    declare playerId: string
    declare metadata?: PassMetadata

    constructor(data: Pass) {
        super(data, PassValidator)
    }

    // Pass: nothing happens but the turn ending; never the game's forced first action
    // (rules-interpretations: Actions offered, The forced first charter).
    verdict(state: HydratedGulfMobileOhioGameState): PassVerdict {
        if (turnPlayerId(state) !== this.playerId) {
            return { legal: false, reason: 'not-your-turn' }
        }
        if (state.firstCharterForced) {
            return { legal: false, reason: 'first-charter-forced' }
        }
        return { legal: true }
    }

    apply(state: HydratedGulfMobileOhioGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`${this.playerId} cannot pass: ${verdict.reason}`)
        }
        this.metadata = { turn: turnNumber(state) }
    }
}
