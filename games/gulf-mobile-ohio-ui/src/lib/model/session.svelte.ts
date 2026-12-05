import {
    GameSession,
    undoableStagedSelection,
    type PresentedTransition
} from '@tabletop/frontend-components'
import {
    ActionType,
    AuctionCommon,
    CUBE_COST,
    CharterRailroad,
    ChooseColour,
    ChooseHome,
    DropOut,
    FinishBuild,
    MachineState,
    Pass,
    PlaceBid,
    PlaceCube,
    PresidentialExpansion,
    auctionableCommonIds,
    buildLimits,
    charterableRailroadIds,
    cubeVpTotal,
    cubesLeft,
    homeOptions,
    isEndGame,
    isPlaceCube,
    leadingColours,
    legalPlacements,
    moneyLeft,
    minimumBid,
    presidentialRailroadIds,
    railroadsIn,
    treasuryOf,
    type BoardMap,
    type CityId,
    type GulfMobileOhioGameState,
    type HexId,
    type HydratedGulfMobileOhioGameState,
    type RailroadColour,
    type RailroadId,
    type ShareKind
} from '@tabletop/gulf-mobile-ohio'
import { TableMotion } from '$lib/animators/motion.svelte.js'
import { tableAnimator } from '$lib/animators/tableAnimator.js'
import { boardGeometry, type BoardGeometry } from '$lib/utils/boardGeometry.js'
import { PickStep } from '$lib/utils/pickFocus.js'
import { endPanelOf, endRanking, type EndPanel, type EndView } from '$lib/utils/gameEnd.js'
import { historyTurns, type HistoryTurn } from '$lib/utils/history.js'
import { railroadCards, type RailroadCardView } from '$lib/utils/railroadCards.js'
import {
    playerCards,
    statusView,
    type PlayerCardView,
    type StatusView
} from '$lib/utils/tableStatus.js'
import { TurnStageOrder, stageAction, type StagedAction, type TurnSelection } from './selection.js'

type SessionOptions = ConstructorParameters<
    typeof GameSession<GulfMobileOhioGameState, HydratedGulfMobileOhioGameState>
>[0]

// A build pick's tag: what a cube costs, the figure alone.
const CUBE_COST_TAG = `$${CUBE_COST}`

// A hex the player may choose on the map, with the tag its ring carries, if any.
export type BoardPick = { hexId: HexId; tag: string | undefined }

// A railroad in a hex, as the tag a hover or long press shows names it.
export type RailroadTagEntry = { railroadId: RailroadId; text: string }

// The four actions of a turn, each with whether it may be chosen now.
export type ActionChoices = {
    charter: boolean
    common: boolean
    presidential: boolean
    pass: boolean
}

// A seat in an auction: its bid so far, and whether it is out.
export type AuctionSeat = { playerId: string; bid: number | undefined; passed: boolean }

// The share up for auction: its railroad and kind, the seats in bidding order, the seat to bid,
// the least the next bid may be, and that seat's cash, the most it may bid.
export type AuctionView = {
    railroadId: RailroadId
    share: ShareKind
    seats: AuctionSeat[]
    currentBidderId: string | undefined
    leastBid: number
    cash: number
}

// A tied colour the President may choose, with its cubes left.
export type ColourChoice = { colour: RailroadColour; left: number }

// A start city of the railroad being chartered: open to build from, or not.
export type HomeChoice = { cityId: CityId; open: boolean }

// The build under way: its railroad, the money it may still spend, and the victory points its
// cubes have scored so far.
export type BuildView = { railroadId: RailroadId; moneyLeft: number; vp: number }

// The actions a player may undo in their own turn: a colour or home chosen, or a cube placed.
const UNDOABLE_IN_TURN: readonly string[] = [
    ActionType.ChooseColour,
    ActionType.ChooseHome,
    ActionType.PlaceCube
]

export class GulfMobileOhioGameSession extends GameSession<
    GulfMobileOhioGameState,
    HydratedGulfMobileOhioGameState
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

    // A new state draws everything the motion showed ahead of it.
    override beforeNewState(_transition: PresentedTransition) {
        this.motion.settle()
    }

    // The board the game plays: its map's, drawn from its own data.
    board: BoardMap = $derived(this.gameState.board)
    geometry: BoardGeometry = $derived(boardGeometry(this.board))

    myPlayerId = $derived(this.myPlayer?.id)

    // Whose step it is decides which panel shows, and it stays up while a save is in flight. A
    // finished or called game has no step left, even in a hotseat game where every turn is yours.
    protected myStep = $derived(
        this.isMyTurn &&
            !this.isViewingHistory &&
            !this.gameState.result &&
            this.gameCall === undefined
    )

    // The platform drops an action applied while a save is in flight, so no control is offered
    // and no choice is staged until it lands.
    canAct = $derived(this.myStep && !this.busy)

    protected actingIn(...states: MachineState[]): boolean {
        return this.myStep && states.includes(this.gameState.machineState)
    }

    // The seat on the clock: the bidder in an auction, the builder in a build, else the turn's
    // player.
    actingPlayerId: string | undefined = $derived(
        this.gameState.activePlayerIds[0] ?? this.gameState.turnManager.currentTurn()?.playerId
    )

    choosingAction = $derived(this.actingIn(MachineState.ChoosingAction))
    bidding = $derived(this.actingIn(MachineState.Bidding))
    choosingColour = $derived(this.actingIn(MachineState.ChoosingColour))
    choosingHome = $derived(this.actingIn(MachineState.ChoosingHome))
    building = $derived(this.actingIn(MachineState.Building))

    // Undo shows only when the player has something to undo this turn: an action pressed but not
    // yet sent, a colour or home chosen, or a cube placed. It is hidden while choosing an action,
    // during an auction, on others' turns and at the end.
    undoShown = $derived(
        this.myStep &&
            (this.hasLocalSelection ||
                (this.undoableAction !== undefined &&
                    this.undoableAction.playerId === this.myPlayerId &&
                    UNDOABLE_IN_TURN.includes(this.undoableAction.type) &&
                    [MachineState.ChoosingHome, MachineState.Building].includes(
                        this.gameState.machineState
                    )))
    )

    // The railroad the map forces the game's first action to charter, while it is.
    forcedRailroadId: RailroadId | undefined = $derived.by(() => {
        if (!this.choosingAction || !this.gameState.firstCharterForced) {
            return undefined
        }
        const [railroadId] = charterableRailroadIds(this.gameState)
        return this.validActionTypes.includes(ActionType.Pass) ? undefined : railroadId
    })

    // The four actions of a turn, each with whether the engine offers it now; none while the first
    // action is forced.
    actionChoices: ActionChoices | undefined = $derived.by(() => {
        if (!this.choosingAction || this.forcedRailroadId !== undefined) {
            return undefined
        }
        const valid = this.validActionTypes
        return {
            charter: valid.includes(ActionType.CharterRailroad),
            common: valid.includes(ActionType.AuctionCommon),
            presidential: valid.includes(ActionType.PresidentialExpansion),
            pass: valid.includes(ActionType.Pass)
        }
    })

    // The action staged by its first press, waiting for its railroad.
    stagedAction: StagedAction | undefined = $derived(
        this.choosingAction ? this.turnSelection.action?.value : undefined
    )

    chooseAction(action: StagedAction) {
        if (this.canAct && this.actionChoices?.[action]) {
            this.turnSelection = stageAction(this.turnSelection, action)
        }
    }

    async pass() {
        if (this.canAct && this.actionChoices?.pass) {
            await this.applyAction(this.createPlayerAction(Pass, {}))
        }
    }

    // The railroads the staged action may take, in the map's order.
    private railroadsFor(action: StagedAction, playerId: string): RailroadId[] {
        switch (action) {
            case 'charter':
                return charterableRailroadIds(this.gameState)
            case 'common':
                return auctionableCommonIds(this.gameState)
            case 'presidential':
                return presidentialRailroadIds(this.gameState, playerId)
        }
    }

    // The railroads the player may press now: the forced one, or those the staged action offers.
    pickableRailroadIds: RailroadId[] = $derived.by(() => {
        const playerId = this.myPlayerId
        if (this.forcedRailroadId !== undefined) {
            return [this.forcedRailroadId]
        }
        if (this.stagedAction === undefined || playerId === undefined) {
            return []
        }
        return this.railroadsFor(this.stagedAction, playerId)
    })

    // The railroad in play: the share up for auction, or the railroad being chartered or built.
    railroadInPlayId: RailroadId | undefined = $derived(
        this.gameState.auction?.railroadId ?? this.gameState.building?.railroadId
    )

    // Every railroad's card, the railroads the player may press now gold-edged (none while a move
    // saves) and the railroad in play edged in ink.
    railroadCards: RailroadCardView[] = $derived(
        railroadCards(
            {
                board: this.board,
                railroads: this.motion.railroads(this.gameState.railroads),
                shares: this.motion.shares(this.gameState.shares)
            },
            {
                pickableIds: this.canAct ? this.pickableRailroadIds : [],
                inPlayId: this.railroadInPlayId
            }
        )
    )

    async chooseRailroad(railroadId: RailroadId) {
        if (!this.canAct || !this.pickableRailroadIds.includes(railroadId)) {
            return
        }
        const action = this.forcedRailroadId === undefined ? this.stagedAction : 'charter'
        switch (action) {
            case 'charter':
                await this.applyAction(this.createPlayerAction(CharterRailroad, { railroadId }))
                return
            case 'common':
                await this.applyAction(this.createPlayerAction(AuctionCommon, { railroadId }))
                return
            case 'presidential':
                await this.applyAction(
                    this.createPlayerAction(PresidentialExpansion, { railroadId })
                )
                return
        }
    }

    // The auction under way, its seats in bidding order (clockwise from the player who put the
    // share up).
    auctionView: AuctionView | undefined = $derived.by(() => {
        const auction = this.gameState.auction
        if (!auction || this.gameState.machineState !== MachineState.Bidding) {
            return undefined
        }
        const bidding = this.gameState.bidding()
        const currentBidderId = bidding.currentBidderId
        return {
            railroadId: auction.railroadId,
            share: auction.share,
            seats: auction.bidding.participants.map((participant) => ({
                playerId: participant.playerId,
                bid: participant.bid,
                passed: participant.passed
            })),
            currentBidderId,
            leastBid: minimumBid(bidding),
            cash:
                currentBidderId === undefined
                    ? 0
                    : this.gameState.getPlayerState(currentBidderId).cash
        }
    })

    async placeBid(amount: number) {
        const view = this.auctionView
        if (
            !this.canAct ||
            !this.bidding ||
            !view ||
            !Number.isInteger(amount) ||
            amount < view.leastBid ||
            amount > view.cash
        ) {
            return
        }
        await this.applyAction(this.createPlayerAction(PlaceBid, { amount }))
    }

    async dropOut() {
        if (this.canAct && this.bidding) {
            await this.applyAction(this.createPlayerAction(DropOut, {}))
        }
    }

    // Who the table waits for: "Rhys to act".
    waitingLine: string = $derived(
        this.actingPlayerId ? `${this.getPlayerName(this.actingPlayerId)} to act` : ''
    )

    // Once the game has ended: its winners, the turn it ended after and every player ranked by
    // final VP, from its end's record; while the end plays, the end it is showing.
    gameEnd: EndView | undefined = $derived.by(() => {
        if (this.motion.endAhead) return this.motion.endAhead
        const endGame = this.actions.findLast(isEndGame)
        if (this.gameState.result === undefined || !endGame?.metadata) {
            return undefined
        }
        const { winningPlayerIds, turn, vp } = endGame.metadata
        return { winnerIds: winningPlayerIds, turn, ranking: endRanking(vp, winningPlayerIds) }
    })

    // The History tab's turns, oldest first, told from the actions' inputs and metadata.
    historyTurns: HistoryTurn[] = $derived(
        historyTurns(this.actions, this.board, (playerId) => this.getPlayerName(playerId))
    )

    // What the end panel shows: the called ending, the ranking, or the winner line alone.
    endPanel: EndPanel = $derived(
        endPanelOf({
            called: this.gameCall !== undefined,
            end: this.gameEnd,
            winnerIds: this.gameState.winningPlayerIds
        })
    )

    // "Tovah wins", or "Tovah and Imre share the win": from the end's record, or the game's result.
    winnerLine: string = $derived.by(() => {
        const winnerIds = this.gameEnd?.winnerIds ?? this.gameState.winningPlayerIds
        const names = winnerIds.map((playerId) => this.getPlayerName(playerId))
        if (names.length === 0) return ''
        if (names.length === 1) return `${names[0]} wins`
        return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} share the win`
    })

    // The railroad being chartered, while its colour or home city is chosen.
    charterRailroadId: RailroadId | undefined = $derived(
        this.choosingColour || this.choosingHome ? this.gameState.building?.railroadId : undefined
    )

    // The tied colours, each with its cubes left; the step shows only when there is a choice.
    colourChoices: ColourChoice[] = $derived(
        this.choosingColour
            ? leadingColours(this.gameState).map((colour) => ({
                  colour,
                  left: cubesLeft(this.gameState, colour)
              }))
            : []
    )

    // The status block: progress, the seats with the seat to act, the sale marker and the cubes
    // left, the tied colours edged while the player chooses one.
    tableStatus: StatusView = $derived(
        statusView(this.gameState, {
            actingPlayerId: this.actingPlayerId,
            tiedColours: this.colourChoices.map((choice) => choice.colour)
        })
    )

    // The Players tab's cards, in turn order.
    playerCards: PlayerCardView[] = $derived(playerCards(this.gameState, this.actingPlayerId))

    async chooseColour(colour: RailroadColour) {
        if (this.canAct && this.colourChoices.some((choice) => choice.colour === colour)) {
            await this.applyAction(this.createPlayerAction(ChooseColour, { colour }))
        }
    }

    // The railroad's start cities, each open to build from or not; the step shows only when there
    // is a choice.
    homeChoices: HomeChoice[] = $derived.by(() => {
        const building = this.gameState.building
        if (!this.choosingHome || !building) {
            return []
        }
        const open = homeOptions(
            this.board,
            this.gameState,
            building.railroadId,
            treasuryOf(building)
        )
        return this.board
            .railroad(building.railroadId)
            .startCityIds.map((cityId) => ({ cityId, open: open.includes(cityId) }))
    })

    async chooseHome(cityId: CityId) {
        if (
            this.canAct &&
            this.homeChoices.some((choice) => choice.open && choice.cityId === cityId)
        ) {
            await this.applyAction(this.createPlayerAction(ChooseHome, { cityId }))
        }
    }

    // The open home cities, ringed on the map with no tag; none while a save is in flight.
    private homePicks: BoardPick[] = $derived(
        this.canAct
            ? this.homeChoices
                  .filter((choice) => choice.open)
                  .map((choice) => ({ hexId: this.board.cityHexId(choice.cityId), tag: undefined }))
            : []
    )

    // The build under way, for its band.
    buildView: BuildView | undefined = $derived.by(() => {
        const building = this.gameState.building
        if (!this.building || !building) {
            return undefined
        }
        const cubes =
            building.cubesPlaced > 0
                ? this.actions.filter(isPlaceCube).slice(-building.cubesPlaced)
                : []
        return {
            railroadId: building.railroadId,
            moneyLeft: moneyLeft(this.gameState, building),
            vp: cubes.reduce(
                (sum, cube) => sum + (cube.metadata ? cubeVpTotal(cube.metadata.vp) : 0),
                0
            )
        }
    })

    // A cube may still be placed: the map has rings, and the hint stays while a move saves.
    placeOffered: boolean = $derived(
        this.building && this.validActionTypes.includes(ActionType.PlaceCube)
    )

    // Finish build, once the build may finish; with nothing left to place it is the only choice.
    finishOffered: boolean = $derived(
        this.building && this.validActionTypes.includes(ActionType.FinishBuild)
    )

    async finishBuild() {
        if (this.canAct && this.finishOffered) {
            await this.applyAction(this.createPlayerAction(FinishBuild, {}))
        }
    }

    // Where a cube may go now, each ring tagged with its cost; none while a save is in flight.
    private buildPicks: BoardPick[] = $derived.by(() => {
        const building = this.gameState.building
        if (!this.canAct || !this.building || !building) {
            return []
        }
        return legalPlacements(
            this.board,
            this.gameState,
            building.railroadId,
            buildLimits(this.gameState, building)
        ).map((hexId) => ({ hexId, tag: CUBE_COST_TAG }))
    })

    // The map step the acting player is in, kept through a save in flight.
    pickStep: PickStep | undefined = $derived(
        this.building ? PickStep.Build : this.choosingHome ? PickStep.Home : undefined
    )

    // The hexes the player may choose on the map now.
    picks: BoardPick[] = $derived(this.building ? this.buildPicks : this.homePicks)

    async chooseHex(hexId: HexId) {
        if (!this.canAct) {
            return
        }
        if (this.buildPicks.some((pick) => pick.hexId === hexId)) {
            await this.applyAction(this.createPlayerAction(PlaceCube, { hexId }))
            return
        }
        const cityId = this.board.cityIn(hexId)
        if (cityId !== undefined && this.homePicks.some((pick) => pick.hexId === hexId)) {
            await this.chooseHome(cityId)
        }
    }

    // The railroads in a hex, by abbreviation, in the order they arrived.
    railroadTagOf(hexId: HexId): RailroadTagEntry[] {
        return railroadsIn(this.gameState.track, hexId).map((railroadId) => ({
            railroadId,
            text: this.board.railroad(railroadId).abbreviation
        }))
    }

    railroadName(railroadId: RailroadId): string {
        return this.board.railroad(railroadId).name
    }

    railroadAbbreviation(railroadId: RailroadId): string {
        return this.board.railroad(railroadId).abbreviation
    }
}
