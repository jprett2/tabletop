import { GameAction, HydratableAction, MachineContext, assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RailroadId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { auctionableCommonIds } from '../rules/actionsOffered.js'
import { openShareAuction } from '../rules/auction.js'
import { ActionTurn, turnNumber, turnPlayerId } from '../rules/turns.js'

export type AuctionCommonRefusal = 'not-your-turn' | 'first-charter-forced' | 'not-auctionable'

export type AuctionCommonVerdict = { legal: true } | { legal: false; reason: AuctionCommonRefusal }

export type AuctionCommonMetadata = Type.Static<typeof AuctionCommonMetadata>
export const AuctionCommonMetadata = Type.Object({
    turn: ActionTurn
})

export type AuctionCommon = Type.Static<typeof AuctionCommon>
export const AuctionCommon = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.AuctionCommon),
            playerId: Type.String(),
            metadata: Type.Optional(AuctionCommonMetadata),
            railroadId: RailroadId
        })
    ])
)

export const AuctionCommonValidator = Compile(AuctionCommon)

export function isAuctionCommon(action?: GameAction): action is AuctionCommon {
    return action?.type === ActionType.AuctionCommon
}

export class HydratedAuctionCommon
    extends HydratableAction<typeof AuctionCommon>
    implements AuctionCommon
{
    declare type: ActionType.AuctionCommon
    declare playerId: string
    declare metadata?: AuctionCommonMetadata
    declare railroadId: RailroadId

    constructor(data: AuctionCommon) {
        super(data, AuctionCommonValidator)
    }

    // Auction a Common Share: the turn player puts up the Common share of a chartered railroad, one
    // not sold yet (rules-interpretations: Which Common shares can be auctioned).
    verdict(state: HydratedGulfMobileOhioGameState): AuctionCommonVerdict {
        if (turnPlayerId(state) !== this.playerId) {
            return { legal: false, reason: 'not-your-turn' }
        }
        if (state.firstCharterForced) {
            return { legal: false, reason: 'first-charter-forced' }
        }
        if (!auctionableCommonIds(state).includes(this.railroadId)) {
            return { legal: false, reason: 'not-auctionable' }
        }
        return { legal: true }
    }

    // The Charter share turns to its $3 side as its Common share is put up, and stays turned.
    apply(state: HydratedGulfMobileOhioGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`${this.railroadId}'s Common share cannot be put up: ${verdict.reason}`)
        }
        const shares = state.shares[this.railroadId]
        assertExists(shares, `${this.railroadId} has no shares`)
        state.shares[this.railroadId] = { ...shares, charterFlipped: true }
        openShareAuction(state, {
            railroadId: this.railroadId,
            share: 'common',
            openerId: this.playerId
        })
        this.metadata = { turn: turnNumber(state) }
    }
}
