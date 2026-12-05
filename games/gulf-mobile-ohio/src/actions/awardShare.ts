import { GameAction, HydratableAction, MachineContext, assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RailroadId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import { ShareKind, type HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { ActionTurn, turnNumber } from '../rules/turns.js'

export type AwardShareRefusal = 'no-auction' | 'bidding-open' | 'not-the-winner'

export type AwardShareVerdict = { legal: true } | { legal: false; reason: AwardShareRefusal }

export type AwardShareMetadata = Type.Static<typeof AwardShareMetadata>
export const AwardShareMetadata = Type.Object({
    turn: ActionTurn,
    railroadId: RailroadId,
    share: ShareKind,
    price: Type.Integer({ minimum: 0 })
})

export type AwardShare = Type.Static<typeof AwardShare>
export const AwardShare = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.AwardShare),
            playerId: Type.String(),
            metadata: Type.Optional(AwardShareMetadata)
        })
    ])
)

export const AwardShareValidator = Compile(AwardShare)

export function isAwardShare(action?: GameAction): action is AwardShare {
    return action?.type === ActionType.AwardShare
}

// The game's own action once one bidder is left: the last one in takes the share.
export class HydratedAwardShare extends HydratableAction<typeof AwardShare> implements AwardShare {
    declare type: ActionType.AwardShare
    declare playerId: string
    declare metadata?: AwardShareMetadata

    constructor(data: AwardShare) {
        super(data, AwardShareValidator)
    }

    verdict(state: HydratedGulfMobileOhioGameState): AwardShareVerdict {
        if (state.auction === undefined) {
            return { legal: false, reason: 'no-auction' }
        }
        const winner = state.bidding().winner
        if (winner === undefined) {
            return { legal: false, reason: 'bidding-open' }
        }
        if (winner.playerId !== this.playerId) {
            return { legal: false, reason: 'not-the-winner' }
        }
        return { legal: true }
    }

    // An auction's winner pays the bid, which becomes the money for this one build, and holds the
    // share: the President of a chartered railroad, or the Common share's holder.
    apply(state: HydratedGulfMobileOhioGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`The share cannot go to ${this.playerId}: ${verdict.reason}`)
        }
        const auction = state.auction
        const winner = state.bidding().winner
        assertExists(auction, 'No share is up for auction')
        assertExists(winner, 'The auction has no winner')
        const { railroadId, share } = auction
        const shares = state.shares[railroadId]
        assertExists(shares, `${railroadId} has no shares`)
        state.getPlayerState(this.playerId).cash -= winner.amount
        state.shares[railroadId] =
            share === 'charter'
                ? { ...shares, charterHolderId: this.playerId }
                : { ...shares, commonHolderId: this.playerId }
        state.auction = undefined
        state.building = {
            kind: share,
            playerId: this.playerId,
            railroadId,
            treasury: winner.amount,
            cubesPlaced: 0
        }
        this.metadata = { turn: turnNumber(state), railroadId, share, price: winner.amount }
    }
}
