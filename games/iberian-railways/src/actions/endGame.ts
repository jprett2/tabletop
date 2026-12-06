import { GameAction, GameResult, HydratableAction, type MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ActionType } from '../definition/actions.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'
import { AwardResult, RankedPlayer } from '../rules/scoring.js'
import { RoundNumber } from './round.js'

// The end panel's record: each award with its figure and winners, and the final ranking.
export type EndGameMetadata = Type.Static<typeof EndGameMetadata>
export const EndGameMetadata = Type.Object({
    // The round the last turn was taken in, which this action closes.
    round: RoundNumber,
    awards: Type.Array(AwardResult),
    ranking: Type.Array(RankedPlayer),
    winningPlayerIds: Type.Array(Type.String())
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

// Scores the awards and records the result once the last turn has ended
// (rules-interpretations.md, Awards, Winning).
export class HydratedEndGame extends HydratableAction<typeof EndGame> implements EndGame {
    declare type: ActionType.EndGame
    declare metadata?: EndGameMetadata

    constructor(data: EndGame) {
        super(data, EndGameValidator)
    }

    apply(state: HydratedIberianRailwaysGameState, _context?: MachineContext) {
        const round = state.currentRoundNumber()
        state.roundManager.endRound(state.actionCount)
        const { awards, ranking, winningPlayerIds } = state.score()
        state.winningPlayerIds = winningPlayerIds
        state.result = winningPlayerIds.length > 1 ? GameResult.Draw : GameResult.Win
        this.metadata = { round, awards, ranking, winningPlayerIds }
    }
}
