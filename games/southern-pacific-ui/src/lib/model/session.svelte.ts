import { assertExists } from '@tabletop/common'
import {
    GameSession,
    undoableStagedSelection,
    type PresentedTransition
} from '@tabletop/frontend-components'
import {
    AcceptOffer,
    AuctionKind,
    BuildTrack,
    BUILDS_PER_OPERATION,
    BUYS_PER_OPERATION,
    CounterOffer,
    DeclineOffer,
    FinishTrack,
    HydratedAcceptOffer,
    HydratedCounterOffer,
    HydratedDeclineOffer,
    HydratedPassBid,
    HydratedWithdrawOffer,
    LINK_COST,
    MachineState,
    OfferBullShare,
    OfferPurchase,
    OfferStock,
    PassBid,
    PassOffer,
    PayDividends,
    PlaceBid,
    RAILROAD_ORDER,
    SaleParty,
    SHARES_PER_RAILROAD,
    SkipStep,
    TRACK_CUBES_PER_RAILROAD,
    WithdrawOffer,
    awaitedPresidentId,
    pendingSaleTerms,
    richestPlayerIds,
    sellerRailroadId,
    type HydratedSpGameState,
    type RailroadId,
    type SpGameState
} from '@tabletop/southern-pacific'
import { TableMotion } from '$lib/animators/motion.svelte.js'
import { cityValueIn } from '$lib/animators/plan.js'
import { tableAnimator } from '$lib/animators/tableAnimator.js'
import { withinRange, type AmountRange } from '$lib/utils/amounts.js'
import type { PlacedRing, Ring } from '$lib/utils/boardLayout.js'
import { tiebreakLine } from '$lib/utils/describeAction.js'
import { pickLayout, type MapLabel, type PickLayout } from '$lib/utils/mapLabels.js'
import { rankingOf, type RankedSeat } from '$lib/utils/ranking.js'
import { linkName, railroadShortName } from '$lib/utils/mapNames.js'
import {
    holdingsInSeatOrder,
    shareCircles,
    type Holding,
    type ShareCircles
} from '$lib/utils/shares.js'
import { PurchaseStageOrder, selectPurchaseLink, type PurchaseSelection } from './selection.js'

type SessionOptions = ConstructorParameters<typeof GameSession<SpGameState, HydratedSpGameState>>[0]

export enum OperatingStep {
    OfferStock = 'OfferStock',
    BuildOrBuy = 'BuildOrBuy',
    PayDividends = 'PayDividends'
}

export enum LinkTargetKind {
    Free = 'Free',
    Build = 'Build',
    Buy = 'Buy'
}

// The map steps whose rings the zoom follows: the free first link, and building or buying track.
export enum PickStep {
    Free = 'Free',
    Build = 'Build'
}

export type LinkTarget = { linkId: string; kind: LinkTargetKind }

// The tag over a ring: what pressing it does.
export function ringTag(kind: LinkTargetKind): string {
    switch (kind) {
        case LinkTargetKind.Free:
            return 'Free'
        case LinkTargetKind.Build:
            return `$${LINK_COST}`
        case LinkTargetKind.Buy:
            return 'Buy'
    }
}

// The railroad operating now, for every seat: its step and the figures its band shows.
export type OperationView = {
    railroadId: RailroadId
    step: OperatingStep
    presidentId: string
    treasury: number
    income: number
    unsold: number
    buildsLeft: number
    buysLeft: number
}

// The prompt band over the action row: in the railroad's colour while one is in play.
export type BandView = {
    railroadId?: RailroadId
    title: string
    aside: string
    // The Bull Market card drawn beside the aside, in the Bull Market's offers.
    bullMarketCard?: boolean
}

// A seat's shares of one railroad, and whether it presides over it.
export type HoldingView = { railroadId: RailroadId; count: number; president: boolean }

export type PlayerCardView = {
    playerId: string
    cash: number
    // In Railroad Order, only the railroads the seat holds.
    holdings: HoldingView[]
    shares: number
    holdsCard: boolean
    toAct: boolean
}

export type { RankedSeat } from '$lib/utils/ranking.js'

export type HighBid = { playerId: string; amount: number }

export type AuctionView = {
    kind: AuctionKind
    railroadId: RailroadId
    openerId: string
    high: HighBid | undefined
    currentBidderId: string | undefined
    smallestBid: number
}

// A seat in the auction under way, in bidding order: its last bid, or a pass; whether it is the
// seat to bid, and whether its bid is the high bid.
export type AuctionToken = {
    playerId: string
    bid: number | undefined
    passed: boolean
    toBid: boolean
    high: boolean
}

// The share on the block, for its certificate.
export type AuctionShare = { railroadId: RailroadId; president: boolean }

// A Buy ring pressed: the link, both railroads, and the prices the buyer may offer.
export type PurchaseView = {
    linkId: string
    buyerRailroadId: RailroadId
    sellerRailroadId: RailroadId
    range: AmountRange
    onePresident: boolean
}

export type SaleView = {
    linkId: string
    buyerRailroadId: RailroadId
    sellerRailroadId: RailroadId
    price: number
    awaiting: SaleParty
    awaitedPlayerId: string
    counterRange: AmountRange
}

export type DividendView = {
    railroadId: RailroadId
    income: number
    treasury: number
    highest: number
    holdings: Holding[]
}

export type RailroadCardView = {
    railroadId: RailroadId
    presidentId: string | undefined
    treasury: number
    income: number
    cubesLeft: number
    shares: ShareCircles
}

export type ProgressView = {
    label: string
    cubesPlaced: number
    cubesTotal: number
    sharesHeld: number
    sharesTotal: number
}

export type RailroadStripView = { railroadId: RailroadId; current: boolean; done: boolean }

export type SeatCash = { playerId: string; cash: number }

type BuildFigures = { treasury: number; buildsLeft: number; buysLeft: number }

const BULL_MARKET_STATES: readonly MachineState[] = [
    MachineState.BullMarketCard,
    MachineState.BullMarketOffer,
    MachineState.BullMarketAuction
]

export class SpGameSession extends GameSession<SpGameState, HydratedSpGameState> {
    private purchaseSelection: PurchaseSelection = $state({})

    // The live game's action count, which a newer state moves on while a change plays.
    private liveActionCount: number = $derived(this.actionTarget.state.actionCount)

    // Contract, Animation plan: the table's motion, played by one state-change animator added
    // once for the session's life; it moves nothing while no table is drawn.
    readonly motion = new TableMotion(() => this.liveActionCount)

    constructor(options: SessionOptions) {
        super(options)
        this.localSelections.register(
            undoableStagedSelection(
                PurchaseStageOrder,
                () => this.purchaseSelection,
                (selection) => (this.purchaseSelection = selection)
            )
        )
        this.addGameStateChangeListener(tableAnimator(this.motion))
    }

    // A new state draws everything the motion showed ahead of it.
    override beforeNewState(_transition: PresentedTransition) {
        this.motion.settle()
    }

    myPlayerId = $derived(this.myPlayer?.id)

    // Whose step it is decides which panel shows, and it stays up while a save is in flight. A
    // finished or called game has no step left, even in a hotseat game where every turn is yours.
    private myStep = $derived(
        this.isMyTurn &&
            !this.isViewingHistory &&
            !this.gameState.result &&
            this.gameCall === undefined
    )

    // The platform drops an action applied while a save is in flight, so no control is offered
    // and no choice is staged until it lands.
    canAct = $derived(this.myStep && !this.busy)

    private actingIn(state: MachineState): boolean {
        return this.myStep && this.gameState.machineState === state
    }

    // The seat the table waits on: a bidder or a President answering an offer within another's
    // turn, else the turn's player.
    actingPlayerId: string | undefined = $derived(
        this.gameState.activePlayerIds[0] ?? this.gameState.turnManager.currentTurn()?.playerId
    )

    playerInitial(playerId: string): string {
        return this.getPlayerName(playerId).charAt(0).toUpperCase()
    }

    operation: OperationView | undefined = $derived.by(() => {
        const state = this.gameState
        const operation = state.operation
        const step = this.operatingStep(state.machineState)
        if (!operation || !step) {
            return undefined
        }
        const railroadId = operation.railroadId
        return {
            railroadId,
            step,
            presidentId: state.presidentId(railroadId),
            treasury: state.railroad(railroadId).treasury,
            income: state.income(railroadId),
            unsold: state.unsoldShares(railroadId),
            buildsLeft: BUILDS_PER_OPERATION - operation.built,
            buysLeft: BUYS_PER_OPERATION - operation.bought
        }
    })

    // The step the acting President takes, kept through a save in flight.
    private myOperatingStep: OperatingStep | undefined = $derived(
        this.myStep && this.gameState.auction === undefined ? this.operation?.step : undefined
    )

    offeringStock = $derived(this.myOperatingStep === OperatingStep.OfferStock)
    buildingTrack = $derived(this.myOperatingStep === OperatingStep.BuildOrBuy)
    payingDividends = $derived(this.myOperatingStep === OperatingStep.PayDividends)
    buildingFree = $derived(this.actingIn(MachineState.FreeBuild))

    mayOfferStock = $derived(this.offeringStock && (this.operation?.unsold ?? 0) > 0)

    async offerStock() {
        const railroadId = this.operation?.railroadId
        if (this.canAct && this.mayOfferStock && railroadId) {
            await this.applyAction(this.createPlayerAction(OfferStock, { railroadId }))
        }
    }

    async skipStep() {
        const railroadId = this.operation?.railroadId
        if (this.canAct && (this.offeringStock || this.payingDividends) && railroadId) {
            await this.applyAction(this.createPlayerAction(SkipStep, { railroadId }))
        }
    }

    // The free first link goes to the railroad whose initial auction just ended.
    private freeRailroadId: RailroadId | undefined = $derived(
        this.gameState.machineState === MachineState.FreeBuild
            ? this.gameState.latestInitialAuctionRailroadId()
            : undefined
    )

    pickStep: PickStep | undefined = $derived(
        this.buildingFree ? PickStep.Free : this.buildingTrack ? PickStep.Build : undefined
    )

    linkTargets: LinkTarget[] = $derived.by(() => {
        if (!this.canAct) {
            return []
        }
        const state = this.gameState
        const freeRailroadId = this.freeRailroadId
        if (this.buildingFree && freeRailroadId) {
            return state
                .homeLinks(freeRailroadId)
                .map((linkId) => ({ linkId, kind: LinkTargetKind.Free }))
        }
        const operation = this.operation
        if (!this.buildingTrack || !operation) {
            return []
        }
        const builds = operation.buildsLeft > 0 ? state.buildableLinks(operation.railroadId) : []
        const buys = operation.buysLeft > 0 ? state.buyableLinks(operation.railroadId) : []
        return [
            ...builds.map((linkId) => ({ linkId, kind: LinkTargetKind.Build })),
            ...buys.map((linkId) => ({ linkId, kind: LinkTargetKind.Buy }))
        ]
    })

    // The rings as the map draws them, each with its tag.
    rings: Ring[] = $derived(
        this.linkTargets.map((target) => ({ linkId: target.linkId, tag: ringTag(target.kind) }))
    )

    // The rings with the side each tag sits on, and the city names moved clear of the rings and
    // their tags (or lifted over a ring) in a pick step.
    private pickMap: PickLayout = $derived(pickLayout(this.rings))

    placedRings: PlacedRing[] = $derived(this.pickMap.rings)

    cityLabels: MapLabel[] = $derived(this.pickMap.labels)

    // A staged Buy ring stays only while it is still a Buy ring.
    private stagedPurchaseLinkId: string | undefined = $derived.by(() => {
        const linkId = this.purchaseSelection.link?.value
        return linkId &&
            this.linkTargets.some(
                (target) => target.linkId === linkId && target.kind === LinkTargetKind.Buy
            )
            ? linkId
            : undefined
    })

    purchase: PurchaseView | undefined = $derived.by(() => {
        const linkId = this.stagedPurchaseLinkId
        const operation = this.operation
        if (!linkId || !operation) {
            return undefined
        }
        const seller = sellerRailroadId(this.gameState, linkId)
        return {
            linkId,
            buyerRailroadId: operation.railroadId,
            sellerRailroadId: seller,
            range: { lowest: 0, highest: operation.treasury },
            onePresident: this.gameState.presidentId(seller) === operation.presidentId
        }
    })

    // Where the buyer's price starts: a build's cost, or the whole treasury if that is less.
    openingPrice = $derived(Math.min(LINK_COST, this.purchase?.range.highest ?? 0))

    async clickLink(linkId: string) {
        const target = this.linkTargets.find((candidate) => candidate.linkId === linkId)
        if (!target) {
            return
        }
        if (target.kind === LinkTargetKind.Buy) {
            this.purchaseSelection =
                this.stagedPurchaseLinkId === linkId
                    ? {}
                    : selectPurchaseLink(this.purchaseSelection, linkId)
            return
        }
        const railroadId =
            target.kind === LinkTargetKind.Free ? this.freeRailroadId : this.operation?.railroadId
        if (railroadId) {
            await this.applyAction(this.createPlayerAction(BuildTrack, { railroadId, linkId }))
        }
    }

    async offerPurchase(price: number) {
        const purchase = this.purchase
        if (this.canAct && purchase && withinRange(price, purchase.range)) {
            await this.applyAction(
                this.createPlayerAction(OfferPurchase, {
                    railroadId: purchase.buyerRailroadId,
                    linkId: purchase.linkId,
                    price
                })
            )
        }
    }

    async finishTrack() {
        const railroadId = this.operation?.railroadId
        if (this.canAct && this.buildingTrack && railroadId) {
            await this.applyAction(this.createPlayerAction(FinishTrack, { railroadId }))
        }
    }

    sale: SaleView | undefined = $derived.by(() => {
        const state = this.gameState
        const sale = state.sale
        if (!sale || state.machineState !== MachineState.SaleNegotiation) {
            return undefined
        }
        const terms = pendingSaleTerms(state)
        return {
            linkId: sale.linkId,
            buyerRailroadId: terms.buyerRailroadId,
            sellerRailroadId: terms.sellerRailroadId,
            price: sale.price,
            awaiting: sale.awaiting,
            awaitedPlayerId: awaitedPresidentId(state),
            counterRange: { lowest: 0, highest: state.railroad(terms.buyerRailroadId).treasury }
        }
    })

    // The link a sale is about, outlined in ink for every seat: the one under offer, or the buyer's
    // staged Buy ring.
    saleLinkId: string | undefined = $derived(this.sale?.linkId ?? this.purchase?.linkId)

    answeringSale = $derived(
        this.actingIn(MachineState.SaleNegotiation) &&
            this.sale?.awaitedPlayerId === this.myPlayerId
    )

    private mayAnswer(allowed: (state: HydratedSpGameState, playerId: string) => boolean) {
        const playerId = this.myPlayerId
        return this.answeringSale && playerId !== undefined && allowed(this.gameState, playerId)
    }

    mayAccept = $derived(this.mayAnswer(HydratedAcceptOffer.canAccept))
    mayDecline = $derived(this.mayAnswer(HydratedDeclineOffer.canDecline))
    mayCounter = $derived(this.mayAnswer(HydratedCounterOffer.canCounter))
    mayWithdraw = $derived(this.mayAnswer(HydratedWithdrawOffer.canWithdraw))

    async acceptOffer() {
        if (this.canAct && this.mayAccept) {
            await this.applyAction(this.createPlayerAction(AcceptOffer, {}))
        }
    }

    async declineOffer() {
        if (this.canAct && this.mayDecline) {
            await this.applyAction(this.createPlayerAction(DeclineOffer, {}))
        }
    }

    async withdrawOffer() {
        if (this.canAct && this.mayWithdraw) {
            await this.applyAction(this.createPlayerAction(WithdrawOffer, {}))
        }
    }

    async counterOffer(price: number) {
        const sale = this.sale
        if (
            this.canAct &&
            this.mayCounter &&
            sale &&
            price !== sale.price &&
            withinRange(price, sale.counterRange)
        ) {
            await this.applyAction(this.createPlayerAction(CounterOffer, { price }))
        }
    }

    dividends: DividendView | undefined = $derived.by(() => {
        const operation = this.operation
        if (operation?.step !== OperatingStep.PayDividends) {
            return undefined
        }
        const state = this.gameState
        const railroadId = operation.railroadId
        return {
            railroadId,
            income: operation.income,
            treasury: operation.treasury,
            highest: state.maximumDividendPerShare(railroadId),
            holdings: holdingsInSeatOrder(
                state.railroad(railroadId).owners,
                state.turnManager.turnOrder
            )
        }
    })

    async payDividends(perShare: number) {
        const dividends = this.dividends
        if (
            this.canAct &&
            this.payingDividends &&
            dividends &&
            withinRange(perShare, { lowest: 0, highest: dividends.highest })
        ) {
            await this.applyAction(
                this.createPlayerAction(PayDividends, {
                    railroadId: dividends.railroadId,
                    perShare
                })
            )
        }
    }

    auction: AuctionView | undefined = $derived.by(() => {
        const state = this.gameState
        const auction = state.auction
        if (!auction) {
            return undefined
        }
        const openerId = auction.bidding.auctioneerId
        assertExists(openerId, 'Every share auction has an opener')
        const highBid = auction.bidding.highBid
        const highBidder =
            highBid === undefined
                ? undefined
                : auction.bidding.participants.find((participant) => participant.bid === highBid)
        return {
            kind: auction.kind,
            railroadId: auction.railroadId,
            openerId,
            high:
                highBidder && highBid !== undefined
                    ? { playerId: highBidder.playerId, amount: highBid }
                    : undefined,
            currentBidderId: state.currentBidderId(),
            smallestBid: state.smallestBid()
        }
    })

    // Every seat in the auction in bidding order: open bidding runs clockwise from the opener, and a
    // Bull Market share goes once around from the offerer's left, the offerer last.
    // While a bid or pass plays ahead of the state, the tokens show it (Animation plan).
    auctionTokens: AuctionToken[] = $derived.by(() => {
        const state = this.motion.auctionState(this.gameState)
        const auction = state.auction
        if (!auction) {
            return []
        }
        const highBid = auction.bidding.highBid
        const highBidderId =
            highBid === undefined
                ? undefined
                : auction.bidding.participants.find((participant) => participant.bid === highBid)
                      ?.playerId
        const currentBidderId = state.currentBidderId()
        return auction.bidding.participants.map((participant) => ({
            playerId: participant.playerId,
            bid: participant.bid,
            passed: participant.passed,
            toBid: participant.playerId === currentBidderId,
            high: participant.playerId === highBidderId
        }))
    })

    auctionShare: AuctionShare | undefined = $derived(
        this.auction
            ? {
                  railroadId: this.auction.railroadId,
                  president: this.auction.kind === AuctionKind.InitialAuction
              }
            : undefined
    )

    bidding = $derived(
        this.myStep &&
            this.auction !== undefined &&
            this.auction.currentBidderId === this.myPlayerId
    )

    // The bidder's stepper runs from the smallest bid to their cash.
    bidRange: AmountRange | undefined = $derived.by(() => {
        const auction = this.auction
        const playerId = this.myPlayerId
        if (!this.bidding || !auction || !playerId) {
            return undefined
        }
        return {
            lowest: auction.smallestBid,
            highest: this.gameState.getPlayerState(playerId).cash
        }
    })

    mayPass = $derived(
        this.bidding &&
            this.myPlayerId !== undefined &&
            HydratedPassBid.canPass(this.gameState, this.myPlayerId)
    )

    async placeBid(amount: number) {
        const range = this.bidRange
        if (this.canAct && range && withinRange(amount, range)) {
            await this.applyAction(this.createPlayerAction(PlaceBid, { amount }))
        }
    }

    async passBid() {
        if (this.canAct && this.mayPass) {
            await this.applyAction(this.createPlayerAction(PassBid, {}))
        }
    }

    offeringBullShare = $derived(this.actingIn(MachineState.BullMarketOffer))

    // The railroads with an unsold share the Bull Market offerer may put up.
    bullMarketOffers: RailroadId[] = $derived(
        this.offeringBullShare
            ? RAILROAD_ORDER.filter((railroadId) => this.gameState.unsoldShares(railroadId) > 0)
            : []
    )

    async offerBullShare(railroadId: RailroadId) {
        if (this.canAct && this.bullMarketOffers.includes(railroadId)) {
            await this.applyAction(this.createPlayerAction(OfferBullShare, { railroadId }))
        }
    }

    async passOffer() {
        if (this.canAct && this.offeringBullShare) {
            await this.applyAction(this.createPlayerAction(PassOffer, {}))
        }
    }

    // The railroad on the block or operating, marked on its card; none for a Bull Market share,
    // which is offered across the table.
    activeRailroadId: RailroadId | undefined = $derived(
        this.auction?.kind === AuctionKind.BullMarket
            ? undefined
            : (this.auction?.railroadId ?? this.operation?.railroadId ?? this.sale?.buyerRailroadId)
    )

    // What each city pays each railroad reaching it now, from how many reach it; 0 for none.
    // Both follow the change under way while it plays ahead of the state (Animation plan).
    cityValues: ReadonlyMap<string, number> = $derived.by(() => {
        const state = this.motion.mapState(this.gameState)
        return new Map(state.map.cities.map((city) => [city.id, cityValueIn(state, city.id)]))
    })

    linkOwners: ReadonlyMap<string, RailroadId> = $derived(
        new Map(
            this.motion
                .mapState(this.gameState)
                .links.map((built) => [built.linkId, built.railroadId])
        )
    )

    // The railroads in order for the status block: the one operating or in its initial auction
    // marked, and those already done this round (or already auctioned) dimmed.
    railroadStrip: RailroadStripView[] = $derived.by(() => {
        const state = this.gameState
        const auctioned =
            state.auction?.kind === AuctionKind.InitialAuction
                ? state.auction.railroadId
                : undefined
        const currentId = state.operation?.railroadId ?? auctioned ?? this.freeRailroadId
        const inRound = state.roundNumber() > 0
        const currentIndex = currentId ? RAILROAD_ORDER.indexOf(currentId) : RAILROAD_ORDER.length
        return RAILROAD_ORDER.map((railroadId, index) => ({
            railroadId,
            current: railroadId === currentId,
            done: inRound
                ? index < currentIndex
                : railroadId !== currentId && state.railroad(railroadId).presidentId !== undefined
        }))
    })

    // Each seat's card in the Players tab, in seat order: cash, a count of each railroad held,
    // the Bull Market card and whether it is the seat to act.
    playerCards: PlayerCardView[] = $derived.by(() => {
        const state = this.gameState
        return state.turnManager.turnOrder.map((playerId) => {
            const holdings = RAILROAD_ORDER.map((railroadId) => ({
                railroadId,
                count: state.sharesHeld(railroadId, playerId),
                president: state.railroad(railroadId).presidentId === playerId
            })).filter((holding) => holding.count > 0)
            return {
                playerId,
                cash: state.getPlayerState(playerId).cash,
                holdings,
                shares: holdings.reduce((sum, holding) => sum + holding.count, 0),
                holdsCard: state.bullMarketHolderId === playerId,
                toAct: playerId === this.actingPlayerId && !state.result
            }
        })
    })

    // The finished game, shown ahead of the state while its end plays (Animation plan).
    private endState: HydratedSpGameState = $derived(this.motion.endState(this.gameState))

    private winnerId: string | undefined = $derived(
        this.endState.result ? this.endState.winningPlayerIds[0] : undefined
    )

    // Every seat by cash once the game is over, most first; the winner leads a tie.
    ranking: RankedSeat[] = $derived(rankingOf(this.endState))

    // One plain line when the most cash was tied: who won the tie, on what, and by what.
    tiebreak: string | undefined = $derived.by(() => {
        const winnerId = this.winnerId
        const state = this.endState
        if (!winnerId || richestPlayerIds(state).length < 2) {
            return undefined
        }
        const cash = state.getPlayerState(winnerId).cash
        const holdsCard = winnerId === state.bullMarketHolderId
        return tiebreakLine(this.getPlayerName(winnerId), cash, holdsCard)
    })

    seatCash: SeatCash[] = $derived(
        this.gameState.turnManager.turnOrder.map((playerId) => ({
            playerId,
            cash: this.gameState.getPlayerState(playerId).cash
        }))
    )

    // The railroad cards the player may pick now, edged in gold.
    selectableRailroadIds: RailroadId[] = $derived(this.canAct ? this.bullMarketOffers : [])

    railroadCards: RailroadCardView[] = $derived.by(() => {
        const state = this.gameState
        return state.railroads.map((railroad) => ({
            railroadId: railroad.id,
            presidentId: railroad.presidentId,
            treasury: railroad.treasury,
            income: state.income(railroad.id),
            cubesLeft: state.cubesLeft(railroad.id),
            shares: shareCircles(railroad, state.turnManager.turnOrder)
        }))
    })

    progress: ProgressView = $derived.by(() => {
        const state = this.gameState
        return {
            label: this.progressLabel(state),
            cubesPlaced: Math.max(
                ...RAILROAD_ORDER.map(
                    (railroadId) => TRACK_CUBES_PER_RAILROAD - state.cubesLeft(railroadId)
                )
            ),
            cubesTotal: TRACK_CUBES_PER_RAILROAD,
            sharesHeld: state.railroads.reduce((sum, railroad) => sum + railroad.owners.length, 0),
            sharesTotal: SHARES_PER_RAILROAD * RAILROAD_ORDER.length
        }
    })

    band: BandView = $derived.by(() => this.bandFor(this.endState))

    private bandFor(state: HydratedSpGameState): BandView {
        const auction = this.auction
        const freeRailroadId = this.freeRailroadId
        if (state.result) {
            const winnerId = this.winnerId
            return winnerId
                ? {
                      title: `${this.getPlayerName(winnerId)} wins`,
                      aside: `Game over after round ${state.roundNumber()}`
                  }
                : { title: 'Game over', aside: '' }
        }
        if (auction?.kind === AuctionKind.InitialAuction) {
            return {
                railroadId: auction.railroadId,
                title: `${railroadShortName(auction.railroadId)} · President’s share`,
                aside: `Opened by ${this.getPlayerName(auction.openerId)}`
            }
        }
        if (auction?.kind === AuctionKind.BullMarket) {
            return {
                title: `Bull Market · ${railroadShortName(auction.railroadId)} share`,
                aside: `Offered by ${this.getPlayerName(auction.openerId)} · once around`
            }
        }
        if (state.machineState === MachineState.BullMarketOffer) {
            const holderId = state.bullMarketHolderId
            return holderId
                ? {
                      title: 'Bull Market · offer a share',
                      aside: `${this.getPlayerName(holderId)} holds the card`,
                      bullMarketCard: true
                  }
                : { title: 'Bull Market · offer a share', aside: '' }
        }
        if (freeRailroadId) {
            return {
                railroadId: freeRailroadId,
                title: `${railroadShortName(freeRailroadId)} · Build the free first link`,
                aside: `${this.getPlayerName(state.presidentId(freeRailroadId))} is President`
            }
        }
        const sale = this.sale
        if (sale) {
            return this.saleBand(sale)
        }
        const operation = this.operation
        return operation ? this.operationBand(operation) : { title: '', aside: '' }
    }

    private operationBand(operation: OperationView): BandView {
        const railroadId = operation.railroadId
        const name = railroadShortName(railroadId)
        switch (operation.step) {
            case OperatingStep.OfferStock:
                return {
                    railroadId,
                    title: `${name} · Offer stock`,
                    aside: `Treasury $${operation.treasury} · ${operation.unsold} unsold`
                }
            case OperatingStep.BuildOrBuy: {
                const purchase = this.purchase
                return {
                    railroadId,
                    title: purchase
                        ? `${name} · Offer for ${linkName(purchase.linkId)}`
                        : `${name} · Build or buy track`,
                    aside: this.buildAside(operation)
                }
            }
            case OperatingStep.PayDividends:
                return {
                    railroadId,
                    title: `${name} · Pay dividends`,
                    aside: `Income $${operation.income} · Treasury $${operation.treasury} + $${operation.income}`
                }
        }
    }

    private saleBand(sale: SaleView): BandView {
        const link = linkName(sale.linkId)
        if (sale.awaiting === SaleParty.Seller) {
            const seller = railroadShortName(sale.sellerRailroadId)
            return {
                railroadId: sale.buyerRailroadId,
                title: `${railroadShortName(sale.buyerRailroadId)} offers $${sale.price} for ${link}`,
                aside: this.answeringSale
                    ? `Your answer for ${seller}`
                    : `${this.getPlayerName(sale.awaitedPlayerId)} answers for ${seller}`
            }
        }
        const state = this.gameState
        const operation = state.currentOperation()
        return {
            railroadId: sale.buyerRailroadId,
            title: `${railroadShortName(sale.sellerRailroadId)} counters at $${sale.price} · ${link}`,
            aside: this.buildAside({
                treasury: state.railroad(sale.buyerRailroadId).treasury,
                buildsLeft: BUILDS_PER_OPERATION - operation.built,
                buysLeft: BUYS_PER_OPERATION - operation.bought
            })
        }
    }

    private buildAside(figures: BuildFigures): string {
        return `Treasury $${figures.treasury} · Build ${figures.buildsLeft} left · Buy ${figures.buysLeft} left`
    }

    private operatingStep(machineState: MachineState): OperatingStep | undefined {
        switch (machineState) {
            case MachineState.OfferingStock:
                return OperatingStep.OfferStock
            case MachineState.BuildingTrack:
                return OperatingStep.BuildOrBuy
            case MachineState.PayingDividends:
                return OperatingStep.PayDividends
            default:
                return undefined
        }
    }

    private progressLabel(state: HydratedSpGameState): string {
        const round = state.roundNumber()
        if (round === 0) {
            return 'Initial auctions'
        }
        if (state.result) {
            return `Round ${round} · final`
        }
        return BULL_MARKET_STATES.includes(state.machineState)
            ? `Round ${round} · Bull Market`
            : `Round ${round}`
    }
}
