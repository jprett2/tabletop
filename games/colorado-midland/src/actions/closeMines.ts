import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { withClaims } from '../data/claims.js'
import { DistrictId } from '../data/coloradoMap.js'
import { isPlayerCount } from '../data/playerCounts.js'
import { ActionType } from '../definition/actions.js'
import { ReplacementBox, type HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { closingPositions, mineTrackAfterClosing, replacementBoxes } from '../rules/mines.js'
import { ActionRound, roundNumber } from '../rules/round.js'

export type ClosedMine = Type.Static<typeof ClosedMine>
export const ClosedMine = Type.Object({
    // Where the mine was, counted from the top, 0 for position 1.
    position: Type.Integer({ minimum: 0 }),
    mineId: Type.String({ minLength: 1 }),
    playerId: Type.String(),
    districtId: DistrictId,
    claimNumber: Type.Integer({ minimum: 1 }),
    scored: Type.Boolean()
})

export type CloseMinesMetadata = Type.Static<typeof CloseMinesMetadata>
export const CloseMinesMetadata = Type.Object({
    round: ActionRound,
    // In closing order.
    closed: Type.Array(ClosedMine),
    replacementOrder: Type.Array(ReplacementBox)
})

export type CloseMines = Type.Static<typeof CloseMines>
export const CloseMines = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.CloseMines),
            metadata: Type.Optional(CloseMinesMetadata)
        })
    ])
)

export const CloseMinesValidator = Compile(CloseMines)

export function isCloseMines(action?: GameAction): action is CloseMines {
    return action?.type === ActionType.CloseMines
}

export class HydratedCloseMines extends HydratableAction<typeof CloseMines> implements CloseMines {
    declare type: ActionType.CloseMines
    declare metadata?: CloseMinesMetadata

    constructor(data: CloseMines) {
        super(data, CloseMinesValidator)
    }

    // Close Mines: as many mines as players close, scoring mines topmost first, then unscoring ones;
    // each goes to the discards and its owner takes the next Replacement Order box; the remaining
    // mines move up (rules-interpretations: Closing).
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        const playerCount = state.players.length
        assert(isPlayerCount(playerCount), `No game of ${playerCount} players`)
        const closing = closingPositions(state.mineTrack, playerCount)
        const closed = closing.flatMap((position): ClosedMine[] => {
            const mine = state.mineTrack[position]
            return mine === null || mine === undefined ? [] : [{ position, ...mine }]
        })
        state.replacementOrder = replacementBoxes(state.mineTrack, closing)
        state.discards = closed.reduce(
            (discards, mine) => withClaims(discards, mine.districtId, 1),
            state.discards
        )
        state.mineTrack = mineTrackAfterClosing(state.mineTrack, closing)
        this.metadata = {
            round: roundNumber(state),
            closed,
            replacementOrder: structuredClone(state.replacementOrder)
        }
    }
}
