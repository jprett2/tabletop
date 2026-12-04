import { GameAction, GameResult, HydratableAction, MachineContext, assert } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { coloradoBoard } from '../data/coloradoMap.js'
import { ActionType } from '../definition/actions.js'
import { EndTrigger, type HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { endTriggersAtRoundEnd, winningPlayerIds } from '../rules/endOfGame.js'
import { ActionRound, roundNumber } from '../rules/round.js'

export type PlayerVp = Type.Static<typeof PlayerVp>
export const PlayerVp = Type.Object({
    playerId: Type.String(),
    vp: Type.Integer({ minimum: 0 })
})

export type EndGameMetadata = Type.Static<typeof EndGameMetadata>
export const EndGameMetadata = Type.Object({
    // The last round.
    round: ActionRound,
    triggersMet: Type.Array(EndTrigger, { minItems: 1 }),
    // Final victory points, in seat order.
    vp: Type.Array(PlayerVp),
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

export class HydratedEndGame extends HydratableAction<typeof EndGame> implements EndGame {
    declare type: ActionType.EndGame
    declare metadata?: EndGameMetadata

    constructor(data: EndGame) {
        super(data, EndGameValidator)
    }

    // Check for End of Game: at the end of a round, any end condition ends the game; most victory
    // points wins and tied players share the win (rules-interpretations: End check; Ties).
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        const triggersMet = endTriggersAtRoundEnd(coloradoBoard(), state)
        assert(triggersMet.length > 0, 'No end condition holds, so the game goes on')
        const round = roundNumber(state)
        state.roundManager.endRound(state.actionCount)
        const winners = winningPlayerIds(state.players)
        state.winningPlayerIds = winners
        state.result = winners.length > 1 ? GameResult.Draw : GameResult.Win
        this.metadata = {
            round,
            triggersMet,
            vp: state.players.map((player) => ({ playerId: player.playerId, vp: player.vp })),
            winningPlayerIds: winners
        }
    }
}
