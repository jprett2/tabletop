import { GameAction, GameResult, HydratableAction, MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ActionType } from '../definition/actions.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { EndCause, allColoursOnTheMap, allPassed, winningPlayerIds } from '../rules/endOfGame.js'
import { ActionTurn, turnNumber } from '../rules/turns.js'

export type EndGameRefusal = 'game-goes-on'

export type EndGameVerdict = { legal: true } | { legal: false; reason: EndGameRefusal }

export type PlayerVp = Type.Static<typeof PlayerVp>
export const PlayerVp = Type.Object({
    playerId: Type.String(),
    vp: Type.Integer({ minimum: 0 })
})

export type EndGameMetadata = Type.Static<typeof EndGameMetadata>
export const EndGameMetadata = Type.Object({
    // The last turn.
    turn: ActionTurn,
    cause: EndCause,
    // Final victory points, in turn order.
    vp: Type.Array(PlayerVp),
    winningPlayerIds: Type.Array(Type.String(), { minItems: 1 })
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

// The game's own action as the last turn ends the game.
export class HydratedEndGame extends HydratableAction<typeof EndGame> implements EndGame {
    declare type: ActionType.EndGame
    declare metadata?: EndGameMetadata

    constructor(data: EndGame) {
        super(data, EndGameValidator)
    }

    // The turn's end judged that the game ends: either every player has passed in a row, or a
    // completed charter left all six colours on the map.
    verdict(state: HydratedGulfMobileOhioGameState): EndGameVerdict {
        return allPassed(state) || allColoursOnTheMap(state)
            ? { legal: true }
            : { legal: false, reason: 'game-goes-on' }
    }

    // End of the game: the last turn closes, and the most victory points win, tied players sharing
    // the win. A completed charter sets the passes in a row back to none, so passes in a row by
    // every player name the all-pass end, and otherwise the six colours ended it
    // (rules-interpretations: Six colours on the map, All pass, Most victory points wins; ties
    // share the win).
    apply(state: HydratedGulfMobileOhioGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`The game does not end: ${verdict.reason}`)
        }
        const turn = turnNumber(state)
        state.turnManager.endTurn(state.actionCount)
        const winners = winningPlayerIds(state.players)
        state.winningPlayerIds = winners
        state.result = winners.length > 1 ? GameResult.Draw : GameResult.Win
        this.metadata = {
            turn,
            cause: allPassed(state) ? 'all-passed' : 'six-colours',
            vp: state.players.map((player) => ({ playerId: player.playerId, vp: player.vp })),
            winningPlayerIds: winners
        }
    }
}
