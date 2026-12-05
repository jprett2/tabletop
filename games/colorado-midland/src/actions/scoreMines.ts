import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { coloradoBoard, DistrictId } from '../data/coloradoMap.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { mineScore, withScoringMarks } from '../rules/mines.js'
import { ActionRound, roundNumber } from '../rules/round.js'

export type MineScore = Type.Static<typeof MineScore>
export const MineScore = Type.Object({
    // Counted from the top, 0 for position 1.
    position: Type.Integer({ minimum: 0 }),
    playerId: Type.String(),
    districtId: DistrictId,
    // Which of its district's cards the mine is.
    claimNumber: Type.Integer({ minimum: 1 }),
    vp: Type.Integer({ minimum: 0 })
})

export type ScoreMinesMetadata = Type.Static<typeof ScoreMinesMetadata>
export const ScoreMinesMetadata = Type.Object({
    round: ActionRound,
    // Every mine on the track, top to bottom, with what it scored.
    scores: Type.Array(MineScore)
})

export type ScoreMines = Type.Static<typeof ScoreMines>
export const ScoreMines = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.ScoreMines),
            metadata: Type.Optional(ScoreMinesMetadata)
        })
    ])
)

export const ScoreMinesValidator = Compile(ScoreMines)

export function isScoreMines(action?: GameAction): action is ScoreMines {
    return action?.type === ActionType.ScoreMines
}

export class HydratedScoreMines extends HydratableAction<typeof ScoreMines> implements ScoreMines {
    declare type: ActionType.ScoreMines
    declare metadata?: ScoreMinesMetadata

    constructor(data: ScoreMines) {
        super(data, ScoreMinesValidator)
    }

    // Score Mining VP: going down the Mine Track, each mine scores for its owner (nothing with no
    // railroad in its district, its value with one, double with two or more; rules-interpretations:
    // Scoring counts railroads) and is marked as scoring for the closing step. The true total is
    // kept (rules-interpretations: No cap on victory points).
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        const board = coloradoBoard()
        const scores = state.mineTrack.flatMap((mine, position): MineScore[] =>
            mine === null
                ? []
                : [
                      {
                          position,
                          playerId: mine.playerId,
                          districtId: mine.districtId,
                          claimNumber: mine.claimNumber,
                          vp: mineScore(board, state.track, mine.districtId)
                      }
                  ]
        )
        for (const { playerId, vp } of scores) {
            state.getPlayerState(playerId).vp += vp
        }
        state.mineTrack = withScoringMarks(board, state.track, state.mineTrack)
        this.metadata = { round: roundNumber(state), scores }
    }
}
