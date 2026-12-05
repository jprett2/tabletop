import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import {
    AuctionType,
    GameResult,
    GameState,
    HydratableGameState,
    HydratedRoundManager,
    HydratedTurnManager,
    PassableBidding,
    PrngState,
    RoundManager,
    assert,
    assertExists,
    type RandomState
} from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import { SP_MAP, type SpMap } from '../maps/map.js'
import type { RailroadId } from '../maps/types.js'
import { ShareAuction } from './auction.js'
import { BullMarket } from './bullMarket.js'
import {
    cityIncome,
    cityRailroadCount,
    railroadIncome,
    railroadIncomes,
    type RailroadIncome
} from './income.js'
import { Operation } from './operation.js'
import { HydratedSpPlayerState, SpPlayerState } from './playerState.js'
import { BuiltLink, RailroadState } from './railroadState.js'
import { RAILROAD_ORDER } from './railroads.js'
import { TrackSale } from './sale.js'
import { currentBidderId, smallestBid } from './shareAuctionRules.js'
import { allSharesHeld, maximumDividendPerShare, sharesHeld, unsoldShares } from './shares.js'
import {
    buildableLinks,
    buyableLinks,
    cubesLeft,
    homeLinks,
    linkOwner,
    railroadReach,
    saleKeepsConnected
} from './track.js'

export const CURRENT_SOUTHERN_PACIFIC_REVISION = 1

export type SpGameState = Type.Static<typeof SpGameState>
export const SpGameState = Type.Object({
    ...Type.Omit(GameState, ['players', 'machineState']).properties,
    players: Type.Array(SpPlayerState),
    machineState: Type.Enum(MachineState),
    southernPacificRevision: Type.Number(),
    roundManager: RoundManager,
    // In Railroad Order.
    railroads: Type.Array(RailroadState),
    links: Type.Array(BuiltLink),
    // Drawn at setup to open the first initial auction.
    startPlayerId: Type.String(),
    // Absent before the first Bull Market.
    bullMarketHolderId: Type.Optional(Type.String()),
    auction: Type.Optional(ShareAuction),
    operation: Type.Optional(Operation),
    sale: Type.Optional(TrackSale),
    bullMarket: Type.Optional(BullMarket)
})

export const SpGameStateValidator = Compile(SpGameState)

export class HydratedSpGameState
    extends HydratableGameState<typeof SpGameState, HydratedSpPlayerState>
    implements SpGameState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare protectedPrng?: RandomState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: HydratedSpPlayerState[]
    declare turnManager: HydratedTurnManager
    declare roundManager: HydratedRoundManager
    declare machineState: MachineState
    declare southernPacificRevision: number
    declare result?: GameResult
    declare winningPlayerIds: string[]
    declare railroads: RailroadState[]
    declare links: BuiltLink[]
    declare startPlayerId: string
    declare bullMarketHolderId?: string
    declare auction?: ShareAuction
    declare operation?: Operation
    declare sale?: TrackSale
    declare bullMarket?: BullMarket

    constructor(data: SpGameState) {
        super(data, SpGameStateValidator)
        this.players = data.players.map((player) => new HydratedSpPlayerState(player))
        this.roundManager = new HydratedRoundManager(data.roundManager)
    }

    get map(): SpMap {
        return SP_MAP
    }

    railroad(railroadId: RailroadId): RailroadState {
        const railroad = this.railroads.find((candidate) => candidate.id === railroadId)
        assertExists(railroad, `Unknown railroad ${railroadId}`)
        return railroad
    }

    // Every railroad has a President from the end of its initial auction.
    presidentId(railroadId: RailroadId): string {
        const presidentId = this.railroad(railroadId).presidentId
        assertExists(presidentId, `The ${railroadId} has no President yet`)
        return presidentId
    }

    currentOperation(): Operation {
        const operation = this.operation
        assertExists(operation, 'No railroad is operating')
        return operation
    }

    operatingRailroadId(): RailroadId {
        return this.currentOperation().railroadId
    }

    currentBullMarket(): BullMarket {
        const bullMarket = this.bullMarket
        assertExists(bullMarket, 'No Bull Market is under way')
        return bullMarket
    }

    currentSale(): TrackSale {
        const sale = this.sale
        assertExists(sale, 'No track sale is pending')
        return sale
    }

    // The operating railroad's current President runs its operation, so a President who takes
    // over during Offer Stock carries it on.
    operatingPresidentId(): string {
        return this.presidentId(this.operatingRailroadId())
    }

    // The initial auctions go in Railroad Order, and each one's winner becomes President.
    latestInitialAuctionRailroadId(): RailroadId {
        const railroad = this.railroads.findLast((candidate) => candidate.presidentId !== undefined)
        assertExists(railroad, 'No initial auction has been won')
        return railroad.id
    }

    nextInitialAuctionRailroadId(): RailroadId | undefined {
        return this.railroads.find((candidate) => candidate.presidentId === undefined)?.id
    }

    linkOwner(linkId: string): RailroadId | undefined {
        return linkOwner(this, linkId)
    }

    reach(railroadId: RailroadId): Set<string> {
        return railroadReach(this, railroadId)
    }

    cityRailroadCount(cityId: string): number {
        return cityRailroadCount(this, cityId)
    }

    cityIncome(cityId: string): number {
        return cityIncome(this, cityId)
    }

    income(railroadId: RailroadId): number {
        return railroadIncome(this, railroadId)
    }

    incomes(): RailroadIncome[] {
        return railroadIncomes(this)
    }

    cubesLeft(railroadId: RailroadId): number {
        return cubesLeft(this, railroadId)
    }

    buildableLinks(railroadId: RailroadId): string[] {
        return buildableLinks(this, railroadId, this.railroad(railroadId).treasury)
    }

    homeLinks(railroadId: RailroadId): string[] {
        return homeLinks(this, railroadId)
    }

    buyableLinks(railroadId: RailroadId): string[] {
        return buyableLinks(this, railroadId)
    }

    saleKeepsConnected(linkId: string): boolean {
        return saleKeepsConnected(this, linkId)
    }

    sharesHeld(railroadId: RailroadId, playerId: string): number {
        return sharesHeld(this.railroad(railroadId), playerId)
    }

    unsoldShares(railroadId: RailroadId): number {
        return unsoldShares(this.railroad(railroadId))
    }

    // The open bidding of an initial auction or of Offer Stock.
    bidding(): PassableBidding {
        const bidding = this.auction?.bidding
        assertExists(bidding, 'No auction in progress')
        assert(bidding.type === AuctionType.Simple, 'The auction is not open bidding')
        return new PassableBidding(bidding)
    }

    smallestBid(): number {
        return smallestBid(this)
    }

    currentBidderId(): string | undefined {
        return currentBidderId(this)
    }

    // The round under way, or the last one played; 0 during the initial auctions.
    roundNumber(): number {
        return this.roundManager.series.length
    }

    // Income reaches the treasury as dividends are paid, so the bound counts it in.
    maximumDividendPerShare(railroadId: RailroadId): number {
        const railroad = this.railroad(railroadId)
        return maximumDividendPerShare(
            railroad.treasury + this.income(railroadId),
            railroad.owners.length
        )
    }

    // The railroads with every track cube on the board, in Railroad Order.
    railroadsOutOfCubes(): RailroadId[] {
        return RAILROAD_ORDER.filter((railroadId) => this.cubesLeft(railroadId) === 0)
    }

    allSharesHeld(): boolean {
        return allSharesHeld(this.railroads)
    }

    // Checked only at the end of a round, after the Bull Market.
    endConditionMet(): boolean {
        return this.railroadsOutOfCubes().length > 0 || this.allSharesHeld()
    }
}
