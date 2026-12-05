import type { HydratedAction, MachineStateHandler } from '@tabletop/common'
import type { HydratedSpGameState } from '../model/gameState.js'
import { BuildingTrackStateHandler } from '../stateHandlers/buildingTrack.js'
import { BullMarketAuctionStateHandler } from '../stateHandlers/bullMarketAuction.js'
import { BullMarketCardStateHandler } from '../stateHandlers/bullMarketCard.js'
import { BullMarketOfferStateHandler } from '../stateHandlers/bullMarketOffer.js'
import { EndOfGameStateHandler } from '../stateHandlers/endOfGame.js'
import { EndOfRoundStateHandler } from '../stateHandlers/endOfRound.js'
import { FreeBuildStateHandler } from '../stateHandlers/freeBuild.js'
import { InitialAuctionStateHandler } from '../stateHandlers/initialAuction.js'
import { OfferingStockStateHandler } from '../stateHandlers/offeringStock.js'
import { PayingDividendsStateHandler } from '../stateHandlers/payingDividends.js'
import { SaleNegotiationStateHandler } from '../stateHandlers/saleNegotiation.js'
import { MachineState } from './states.js'

export const SpStateHandlers: Record<
    MachineState,
    MachineStateHandler<HydratedAction, HydratedSpGameState>
> = {
    [MachineState.InitialAuction]: new InitialAuctionStateHandler(),
    [MachineState.FreeBuild]: new FreeBuildStateHandler(),
    [MachineState.OfferingStock]: new OfferingStockStateHandler(),
    [MachineState.BuildingTrack]: new BuildingTrackStateHandler(),
    [MachineState.SaleNegotiation]: new SaleNegotiationStateHandler(),
    [MachineState.PayingDividends]: new PayingDividendsStateHandler(),
    [MachineState.BullMarketCard]: new BullMarketCardStateHandler(),
    [MachineState.BullMarketOffer]: new BullMarketOfferStateHandler(),
    [MachineState.BullMarketAuction]: new BullMarketAuctionStateHandler(),
    [MachineState.EndOfRound]: new EndOfRoundStateHandler(),
    [MachineState.EndOfGame]: new EndOfGameStateHandler()
}
