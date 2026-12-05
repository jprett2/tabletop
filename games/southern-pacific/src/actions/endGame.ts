import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import {
    GameAction,
    GameResult,
    HydratableAction,
    MachineContext,
    assert,
    assertExists
} from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { FinalCash, finalCash, richestPlayerIds, winnerId } from '../model/standings.js'

export type EndGameMetadata = Type.Static<typeof EndGameMetadata>
export const EndGameMetadata = Type.Object({
    round: Type.Number(),
    cash: Type.Array(FinalCash),
    tiedPlayerIds: Type.Array(Type.String()),
    bullMarketHolderId: Type.String(),
    winnerId: Type.String()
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

// The player with the most cash wins, ties broken by the Bull Market card.
export class HydratedEndGame extends HydratableAction<typeof EndGame> implements EndGame {
    declare type: ActionType.EndGame
    declare metadata?: EndGameMetadata

    constructor(data: EndGame) {
        super(data, EndGameValidator)
    }

    apply(state: HydratedSpGameState, _context?: MachineContext) {
        assert(state.machineState === MachineState.EndOfGame, 'The game has not ended')
        const bullMarketHolderId = state.bullMarketHolderId
        assertExists(bullMarketHolderId, 'The Bull Market card has a holder')
        const winner = winnerId(state)
        state.winningPlayerIds = [winner]
        state.result = GameResult.Win
        this.metadata = {
            round: state.roundNumber(),
            cash: finalCash(state),
            tiedPlayerIds: richestPlayerIds(state),
            bullMarketHolderId,
            winnerId: winner
        }
    }
}
