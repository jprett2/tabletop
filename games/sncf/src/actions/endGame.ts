import {
    GameAction,
    GameResult,
    HydratableAction,
    MachineContext,
    assert,
    assertExists
} from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedSncfGameState } from '../model/gameState.js'
import { EndTrigger, endTriggers } from '../rules/endOfGame.js'
import { overLimitCount, rankBySeatFromLocomotive, scoreOf } from '../rules/scoring.js'
import { RoundNumber, TurnNumber, turnStamp } from '../rules/turn.js'

// End of the Game: a seat's final score and the shares it held over the stock limit.
export type EndGameScore = Type.Static<typeof EndGameScore>
export const EndGameScore = Type.Object({
    playerId: Type.String(),
    score: Type.Integer(),
    overLimit: Type.Integer({ minimum: 0 })
})

export type EndGameMetadata = Type.Static<typeof EndGameMetadata>
export const EndGameMetadata = Type.Object({
    // The last turn's number and round: the end belongs to the turn that brought it.
    turn: TurnNumber,
    round: RoundNumber,
    triggers: Type.Array(EndTrigger, { minItems: 1 }),
    scores: Type.Array(EndGameScore),
    winningPlayerIds: Type.Array(Type.String())
})

// Every seat's holdings are revealed, so the end is an information reveal: no undo takes the game
// back past it.
export type EndGame = Type.Static<typeof EndGame>
export const EndGame = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['revealsInfo']),
        Type.Object({
            type: Type.Literal(ActionType.EndGame),
            revealsInfo: Type.Literal(true),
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
    declare revealsInfo: true
    declare metadata?: EndGameMetadata

    constructor(data: EndGame) {
        super(data, EndGameValidator)
    }

    // End of the Game: every seat reveals its holdings and scores them; most points wins, and a
    // tie goes to the tied seat latest after the Locomotive's (rules-interpretations: Scoring,
    // Ties).
    apply(state: HydratedSncfGameState, _context?: MachineContext) {
        assert(HydratedEndGame.canEnd(state), 'The game ends only when an end condition holds')
        const scores = state.turnManager.turnOrder.map((playerId) => ({
            playerId,
            score: scoreOf(state, playerId),
            overLimit: overLimitCount(state, playerId)
        }))
        const [winner] = rankBySeatFromLocomotive(
            state,
            Object.fromEntries(scores.map(({ playerId, score }) => [playerId, score]))
        )
        assertExists(winner, 'A game has seats')
        state.winningPlayerIds = [winner]
        state.result = GameResult.Win
        this.metadata = {
            ...turnStamp(state),
            triggers: endTriggers(state),
            scores,
            winningPlayerIds: [winner]
        }
    }

    // End of the Game: the end comes once, after a turn that left an end condition holding.
    static canEnd(state: HydratedSncfGameState): boolean {
        return (
            state.machineState === MachineState.EndOfGame &&
            state.result === undefined &&
            endTriggers(state).length > 0
        )
    }
}
