import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ActionType } from '../definition/actions.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { dropOutOfAuction } from '../rules/auction.js'
import { ActionTurn, turnNumber } from '../rules/turns.js'

export type DropOutRefusal = 'no-auction' | 'not-your-bid' | 'opener-must-bid'

export type DropOutVerdict = { legal: true } | { legal: false; reason: DropOutRefusal }

export type DropOutMetadata = Type.Static<typeof DropOutMetadata>
export const DropOutMetadata = Type.Object({
    turn: ActionTurn
})

export type DropOut = Type.Static<typeof DropOut>
export const DropOut = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.DropOut),
            playerId: Type.String(),
            metadata: Type.Optional(DropOutMetadata)
        })
    ])
)

export const DropOutValidator = Compile(DropOut)

export function isDropOut(action?: GameAction): action is DropOut {
    return action?.type === ActionType.DropOut
}

export class HydratedDropOut extends HydratableAction<typeof DropOut> implements DropOut {
    declare type: ActionType.DropOut
    declare playerId: string
    declare metadata?: DropOutMetadata

    constructor(data: DropOut) {
        super(data, DropOutValidator)
    }

    // An auction: the player whose bid it is may drop out, for good, once the opener has bid; the
    // opener may not drop out before bidding (rules-interpretations: Auction order).
    verdict(state: HydratedGulfMobileOhioGameState): DropOutVerdict {
        if (state.auction === undefined) {
            return { legal: false, reason: 'no-auction' }
        }
        const bidding = state.bidding()
        if (bidding.currentBidderId !== this.playerId) {
            return { legal: false, reason: 'not-your-bid' }
        }
        if (!bidding.hasBid) {
            return { legal: false, reason: 'opener-must-bid' }
        }
        return { legal: true }
    }

    apply(state: HydratedGulfMobileOhioGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`${this.playerId} cannot drop out: ${verdict.reason}`)
        }
        dropOutOfAuction(state, this.playerId)
        this.metadata = { turn: turnNumber(state) }
    }

    static canDropOut(state: HydratedGulfMobileOhioGameState, playerId: string): boolean {
        if (state.auction === undefined) {
            return false
        }
        const bidding = state.bidding()
        return bidding.currentBidderId === playerId && bidding.hasBid
    }
}
