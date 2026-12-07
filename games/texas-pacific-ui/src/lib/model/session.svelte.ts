import type { AuctionParticipant, GameAction } from '@tabletop/common'
import {
    GameSession,
    undoableStagedSelection,
    type PresentedTransition
} from '@tabletop/frontend-components'
import {
    BuildTrack,
    ChooseRanch,
    ChooseStock,
    ChooseTrack,
    DECISIONS,
    DECISION_STEPS_TO_END,
    Decision,
    EndTrack,
    GoWest,
    HydratedTexasPacificGameState,
    MachineState,
    PassBid,
    PlaceBid,
    ShareAuctionKind,
    affordableOffers,
    availableDecisions,
    buildChoices,
    buildCost,
    dividendPerShare,
    goWestOpen,
    holdsShare,
    holdsWestHex,
    minimumBid,
    ranchesTaken,
    smallestBid,
    takeableRanches,
    trackLimit,
    type HexId,
    type RailroadId,
    type TexasPacificGameState
} from '@tabletop/texas-pacific'
import { TableMotion } from '$lib/animators/motion.svelte.js'
import { tableAnimator } from '$lib/animators/tableAnimator.js'
import type { BidRange } from '$lib/utils/bidding.js'
import { PickStep } from '$lib/utils/pickStep.js'
import {
    TurnStageOrder,
    decisionStages,
    stageDecision,
    stageStockRailroad,
    stagesOf,
    type DecisionStages,
    type TurnSelection
} from './selection.js'

type SessionOptions = ConstructorParameters<
    typeof GameSession<TexasPacificGameState, HydratedTexasPacificGameState>
>[0]

export type DecisionView = {
    decision: Decision
    marker: number
    end: number
    available: boolean
}

export type ShareOfferView = {
    railroadId: RailroadId
    minimum: number
}

export type TrackChoiceView = {
    railroadId: RailroadId
    treasury: number
}

export type BuildTarget = {
    hexId: HexId
    cost: number
}

export type BuildView = {
    railroadId: RailroadId
    built: HexId[]
    // Undefined for a railroad with no limit on its builds.
    buildsLeft: number | undefined
    treasury: number
    // What Go West would pay a share, while it may be declared.
    goWestPerShare: number | undefined
    // Whether a build is left that the treasury can pay for.
    canBuild: boolean
}

export type HighBid = { playerId: string; amount: number }

export type AuctionView = {
    kind: ShareAuctionKind
    railroadId: RailroadId
    openerId: string | undefined
    high: HighBid | undefined
    seats: AuctionParticipant[]
    currentBidderId: string | undefined
    smallestBid: number
}

export enum CardMark {
    Selectable = 'Selectable',
    Acting = 'Acting'
}

export class TexasPacificGameSession extends GameSession<
    TexasPacificGameState,
    HydratedTexasPacificGameState
> {
    private turnSelection: TurnSelection = $state({})

    // The live game's action count, which a newer state moves on while a change plays.
    private liveActionCount: number = $derived(this.actionTarget.state.actionCount)

    // Contract, Animation plan: the table's motion, played by one state-change animator added
    // once for the session's life; it moves nothing while no table is drawn.
    readonly motion = new TableMotion(() => this.liveActionCount)

    constructor(options: SessionOptions) {
        super(options)
        this.localSelections.register(
            undoableStagedSelection(
                TurnStageOrder,
                () => this.turnSelection,
                (selection) => (this.turnSelection = selection)
            )
        )
        this.addGameStateChangeListener(tableAnimator(this.motion))
    }

    myPlayerId = $derived(this.myPlayer?.id)

    // Whose step it is decides which panel shows, and it stays up while a save is in flight. A
    // finished or called game has no step left, even in a hotseat game where every turn is yours.
    myStep = $derived(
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

    playerInitial(playerId: string): string {
        return this.getPlayerName(playerId).charAt(0).toUpperCase()
    }

    choosingDecision = $derived(this.actingIn(MachineState.ChoosingDecision))
    bidding = $derived(this.actingIn(MachineState.ShareBidding))
    building = $derived(this.actingIn(MachineState.BuildingTrack))

    private turnPlayerCash = $derived.by(() => {
        const turn = this.gameState.turnManager.currentTurn()
        return turn ? this.gameState.getPlayerState(turn.playerId).cash : 0
    })

    // Every Decision with its marker, whoever is acting; only the turn player may choose one.
    decisions: DecisionView[] = $derived.by(() => {
        const available = availableDecisions(this.gameState, this.turnPlayerCash)
        return DECISIONS.map((decision) => ({
            decision,
            marker: this.gameState.decisions[decision],
            end: DECISION_STEPS_TO_END[decision],
            available: available.includes(decision)
        }))
    })

    stagedDecision: Decision | undefined = $derived(
        this.choosingDecision ? this.turnSelection.decision?.value : undefined
    )

    stagedStockRailroad: RailroadId | undefined = $derived(
        this.stagedDecision === Decision.Stock ? this.turnSelection.stockRailroad?.value : undefined
    )

    pickingDecision = $derived(this.choosingDecision && this.stagedDecision === undefined)

    chooseDecision(decision: Decision) {
        const view = this.decisions.find((candidate) => candidate.decision === decision)
        if (this.canAct && this.choosingDecision && view?.available) {
            this.turnSelection = stageDecision(this.turnSelection, decision)
        }
    }

    // The Decision action your own Undo takes back, and where it stood in the history, until a
    // state other than an Undo's is presented: a hosted Undo presents twice, a local one once.
    private undoing: { stages: DecisionStages; index: number } | undefined

    override willUndo(action: GameAction): void {
        const stages = decisionStages(action)
        this.undoing =
            stages !== undefined && action.index !== undefined
                ? { stages, index: action.index }
                : undefined
    }

    // A new state draws everything the motion showed ahead of it. Undoing a Decision's action
    // returns to the step it was sent from, staged again by hand, so each Undo takes back one
    // step. Not when the view passes to another seat.
    override beforeNewState({ kind }: PresentedTransition): void {
        this.motion.settle()
        if (kind !== 'undo') {
            this.undoing = undefined
            return
        }
        const incoming = this.incomingGameState
        const undoing = this.undoing
        if (
            incoming &&
            undoing &&
            undoing.index === incoming.actionCount &&
            !this.isViewingAsNonActivePlayer
        ) {
            this.turnSelection = stagesOf(undoing.stages)
        }
    }

    shareOffers: ShareOfferView[] = $derived.by(() => {
        const playerId = this.myPlayerId
        if (this.stagedDecision !== Decision.Stock || !playerId) {
            return []
        }
        const cash = this.gameState.getPlayerState(playerId).cash
        return affordableOffers(this.gameState, cash).map((railroadId) => ({
            railroadId,
            minimum: minimumBid(this.gameState, railroadId)
        }))
    })

    chooseStockRailroad(railroadId: RailroadId) {
        if (this.canAct && this.shareOffers.some((offer) => offer.railroadId === railroadId)) {
            this.turnSelection = stageStockRailroad(this.turnSelection, railroadId)
        }
    }

    // The chooser's opening bid runs from the certificate's minimum to their cash.
    openingBidRange: BidRange | undefined = $derived.by(() => {
        const railroadId = this.stagedStockRailroad
        const playerId = this.myPlayerId
        if (railroadId === undefined || !playerId) {
            return undefined
        }
        return {
            lowest: minimumBid(this.gameState, railroadId),
            highest: this.gameState.getPlayerState(playerId).cash
        }
    })

    async openStock(amount: number) {
        const railroadId = this.stagedStockRailroad
        const range = this.openingBidRange
        if (
            this.canAct &&
            railroadId !== undefined &&
            range &&
            amount >= range.lowest &&
            amount <= range.highest
        ) {
            await this.applyAction(this.createPlayerAction(ChooseStock, { railroadId, amount }))
        }
    }

    // A railroad the player holds, not gone West, that could build now or Go West: one that could
    // do neither is not offered (Build nothing always is).
    trackChoices: TrackChoiceView[] = $derived.by(() => {
        const playerId = this.myPlayerId
        if (this.stagedDecision !== Decision.Track || !playerId) {
            return []
        }
        return this.gameState.railroads
            .filter((railroad) => holdsShare(railroad, playerId) && !railroad.wentWest)
            .filter(
                (railroad) =>
                    buildChoices(this.gameState, railroad.id, 0).length > 0 ||
                    holdsWestHex(this.gameState, railroad.id)
            )
            .map((railroad) => ({ railroadId: railroad.id, treasury: railroad.treasury }))
    })

    async chooseTrack(railroadId?: RailroadId) {
        if (!this.canAct || this.stagedDecision !== Decision.Track) {
            return
        }
        if (railroadId === undefined) {
            await this.applyAction(this.createPlayerAction(ChooseTrack, {}))
            return
        }
        if (this.trackChoices.some((choice) => choice.railroadId === railroadId)) {
            await this.applyAction(this.createPlayerAction(ChooseTrack, { railroadId }))
        }
    }

    ranchesTaken = $derived(ranchesTaken(this.gameState))

    ranchTargets: HexId[] = $derived(
        this.canAct && this.stagedDecision === Decision.Ranch ? takeableRanches(this.gameState) : []
    )

    async chooseRanch(hexId?: HexId) {
        if (!this.canAct || this.stagedDecision !== Decision.Ranch) {
            return
        }
        if (hexId === undefined) {
            await this.applyAction(this.createPlayerAction(ChooseRanch, {}))
            return
        }
        if (this.ranchTargets.includes(hexId)) {
            await this.applyAction(this.createPlayerAction(ChooseRanch, { hexId }))
        }
    }

    // The Track Decision under way, for everyone: the railroad building and the hexes built.
    trackDecision = $derived(
        this.gameState.machineState === MachineState.BuildingTrack
            ? this.gameState.trackDecision
            : undefined
    )

    build: BuildView | undefined = $derived.by(() => {
        const decision = this.gameState.trackDecision
        if (!this.building || !decision) {
            return undefined
        }
        const railroadId = decision.railroadId
        const limit = trackLimit(railroadId)
        return {
            railroadId,
            built: decision.built,
            buildsLeft: limit === undefined ? undefined : limit - decision.built.length,
            treasury: this.gameState.railroad(railroadId).treasury,
            goWestPerShare: goWestOpen(this.gameState, decision)
                ? dividendPerShare(this.gameState, railroadId)
                : undefined,
            canBuild: buildChoices(this.gameState, railroadId, decision.built.length).length > 0
        }
    })

    buildTargets: BuildTarget[] = $derived.by(() => {
        const decision = this.gameState.trackDecision
        if (!this.canAct || !this.building || !decision) {
            return []
        }
        const railroadId = decision.railroadId
        return buildChoices(this.gameState, railroadId, decision.built.length).map((hexId) => ({
            hexId,
            cost: buildCost(this.gameState, railroadId, hexId)
        }))
    })

    async buildTrack(hexId: HexId) {
        if (this.buildTargets.some((target) => target.hexId === hexId)) {
            await this.applyAction(this.createPlayerAction(BuildTrack, { hexId }))
        }
    }

    async goWest() {
        if (this.canAct && this.build?.goWestPerShare !== undefined) {
            await this.applyAction(this.createPlayerAction(GoWest, {}))
        }
    }

    async endTrack() {
        if (this.canAct && this.building) {
            await this.applyAction(this.createPlayerAction(EndTrack, {}))
        }
    }

    // The map step the acting player is in, building track or taking a ranch, kept through a
    // save in flight; and the hexes they may pick in it now, none while a save is in flight.
    pickStep: PickStep | undefined = $derived(
        this.building
            ? PickStep.Build
            : this.stagedDecision === Decision.Ranch
              ? PickStep.Ranch
              : undefined
    )

    picks: HexId[] = $derived([
        ...this.buildTargets.map((target) => target.hexId),
        ...this.ranchTargets
    ])

    auction: AuctionView | undefined = $derived.by(() => {
        const auction = this.gameState.shareAuction
        if (!auction || this.gameState.machineState !== MachineState.ShareBidding) {
            return undefined
        }
        return {
            kind: auction.kind,
            railroadId: auction.railroadId,
            openerId: auction.bidding.auctioneerId,
            high: this.highBid(auction.bidding.participants),
            seats: auction.bidding.participants,
            currentBidderId: this.gameState.bidding().currentBidderId,
            smallestBid: smallestBid(this.gameState)
        }
    })

    private highBid(seats: readonly AuctionParticipant[]): HighBid | undefined {
        let high: HighBid | undefined
        for (const seat of seats) {
            if (seat.bid !== undefined && (!high || seat.bid > high.amount)) {
                high = { playerId: seat.playerId, amount: seat.bid }
            }
        }
        return high
    }

    // The bidder's stepper runs from the smallest bid to their cash.
    bidRange: BidRange | undefined = $derived.by(() => {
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

    async placeBid(amount: number) {
        const range = this.bidRange
        if (this.canAct && range && amount >= range.lowest && amount <= range.highest) {
            await this.applyAction(this.createPlayerAction(PlaceBid, { amount }))
        }
    }

    async passBid() {
        if (this.canAct && this.bidding) {
            await this.applyAction(this.createPlayerAction(PassBid, {}))
        }
    }

    cardMarks: ReadonlyMap<RailroadId, CardMark> = $derived.by(() => {
        const marks = new Map<RailroadId, CardMark>()
        if (this.canAct && this.stagedStockRailroad === undefined) {
            for (const offer of this.shareOffers) marks.set(offer.railroadId, CardMark.Selectable)
        }
        if (this.canAct) {
            for (const choice of this.trackChoices) {
                marks.set(choice.railroadId, CardMark.Selectable)
            }
        }
        const acting =
            this.stagedStockRailroad ?? this.trackDecision?.railroadId ?? this.auction?.railroadId
        if (acting) marks.set(acting, CardMark.Acting)
        return marks
    })
}
