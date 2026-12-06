import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { DALLAS } from '../components/map.js'
import { RailroadId } from '../components/railroads.js'
import { ActionType } from '../definition/actions.js'
import { texasPacificOpeningDue } from '../model/events.js'
import { ShareAuctionKind, type HydratedTexasPacificGameState } from '../model/gameState.js'
import { railroadIncome } from '../model/network.js'
import { minimumBid, openShareAuction } from '../model/shareAuction.js'

export type OpenTexasPacificMetadata = Type.Static<typeof OpenTexasPacificMetadata>
export const OpenTexasPacificMetadata = Type.Object({
    income: Type.Integer({ minimum: 0 }),
    openerId: Type.String(),
    minimumBid: Type.Integer({ minimum: 0 }),
    withdrawnPlayerIds: Type.Array(Type.String())
})

export type OpenTexasPacific = Type.Static<typeof OpenTexasPacific>
export const OpenTexasPacific = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.OpenTexasPacific),
            metadata: Type.Optional(OpenTexasPacificMetadata)
        })
    ])
)

export const OpenTexasPacificValidator = Compile(OpenTexasPacific)

export function isOpenTexasPacific(action?: GameAction): action is OpenTexasPacific {
    return action?.type === ActionType.OpenTexasPacific
}

export class HydratedOpenTexasPacific
    extends HydratableAction<typeof OpenTexasPacific>
    implements OpenTexasPacific
{
    declare type: ActionType.OpenTexasPacific
    declare metadata?: OpenTexasPacificMetadata

    constructor(data: OpenTexasPacific) {
        super(data, OpenTexasPacificValidator)
    }

    // The T&P opens: its cube goes in Dallas, beside any railroad already there (rulings:
    // Dallas is open), its income starts at Dallas's $2, and the turn player opens the auction of
    // one T&P certificate at that $2 (rulings: the T&P opening auction).
    apply(state: HydratedTexasPacificGameState, _context?: MachineContext) {
        assert(texasPacificOpeningDue(state), 'The T&P opens only after the 6th Ranch marker')
        state.railroad(RailroadId.TP).track = [DALLAS]
        const openerId = state.turnPlayerId()
        const minimum = minimumBid(state, RailroadId.TP)
        const withdrawnPlayerIds = openShareAuction(
            state,
            ShareAuctionKind.Opening,
            RailroadId.TP,
            openerId
        )
        this.metadata = {
            income: railroadIncome(state, RailroadId.TP),
            openerId,
            minimumBid: minimum,
            withdrawnPlayerIds
        }
    }
}
