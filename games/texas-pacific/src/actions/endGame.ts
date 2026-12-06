import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, GameResult, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { EndCondition, endConditions, isEndCheckDue } from '../model/endCheck.js'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'
import { Tiebreak, standing } from '../model/standings.js'

export type EndGameMetadata = Type.Static<typeof EndGameMetadata>
export const EndGameMetadata = Type.Object({
    endConditions: Type.Array(Type.Enum(EndCondition)),
    winnerIds: Type.Array(Type.String()),
    decidedBy: Type.Enum(Tiebreak)
})

export type EndGame = Type.Static<typeof EndGame>
export const EndGame = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.EndGame),
            metadata: Type.Optional(EndGameMetadata)
        })
    ])
)

export const EndGameValidator = Compile(EndGame)

export function isEndGame(action?: GameAction): action is EndGame {
    return action?.type === ActionType.EndGame
}

export class HydratedEndGame extends HydratableAction<typeof EndGame> implements EndGame {
    declare type: ActionType.EndGame
    declare metadata?: EndGameMetadata

    constructor(data: EndGame) {
        super(data, EndGameValidator)
    }

    // End of game (rulings: the end check): right after General Dividends, when a condition
    // holds, the game ends; the most cash wins, ties broken as the standing gives.
    apply(state: HydratedTexasPacificGameState, _context?: MachineContext) {
        assert(isEndCheckDue(state.rounds), 'The end is checked only right after General Dividends')
        const ended = endConditions(state)
        assert(ended.length > 0, 'No end condition holds')
        const { winnerIds, decidedBy } = standing(state)
        state.winningPlayerIds = winnerIds
        state.result = winnerIds.length > 1 ? GameResult.Draw : GameResult.Win
        this.metadata = { endConditions: ended, winnerIds, decidedBy }
    }
}
