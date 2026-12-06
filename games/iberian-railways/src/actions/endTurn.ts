import { GameAction, HydratableAction, type MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RULE_TABLES } from '../data/ruleTables.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'
import { isRemoved } from '../rules/money.js'
import { RoundNumber } from './round.js'

export type EndTurnMetadata = Type.Static<typeof EndTurnMetadata>
export const EndTurnMetadata = Type.Object({
    round: RoundNumber,
    buildLimit: Type.Integer({ minimum: 0 }),
    buildLimitRaised: Type.Boolean(),
    // The turn player went out of the game.
    removed: Type.Boolean(),
    gameEnds: Type.Boolean()
})

export type EndTurn = Type.Static<typeof EndTurn>
export const EndTurn = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.EndTurn),
            playerId: Type.String(),
            metadata: Type.Optional(EndTurnMetadata)
        })
    ])
)

export const EndTurnValidator = Compile(EndTurn)

export function isEndTurn(action?: GameAction): action is EndTurn {
    return action?.type === ActionType.EndTurn
}

// After the pay-off: removal, the build limit, and the end check (rules-interpretations.md, End of
// a turn).
export class HydratedEndTurn extends HydratableAction<typeof EndTurn> implements EndTurn {
    declare type: ActionType.EndTurn
    declare playerId: string
    declare metadata?: EndTurnMetadata

    constructor(data: EndTurn) {
        super(data, EndTurnValidator)
    }

    apply(state: HydratedIberianRailwaysGameState, _context?: MachineContext) {
        const player = state.getPlayerState(this.playerId)
        const removed = isRemoved(player)
        if (removed) {
            state.out.push(this.playerId)
        }
        const buildLimitRaised =
            state.builtThisTurn && state.buildLimit < RULE_TABLES.buildLimit.maximum
        if (buildLimitRaised) {
            state.buildLimit += 1
        }
        state.builtThisTurn = false
        player.paidOffThisTurn = false
        this.metadata = {
            round: state.currentRoundNumber(),
            buildLimit: state.buildLimit,
            buildLimitRaised,
            removed,
            gameEnds: state.gameEnds()
        }
    }
}
