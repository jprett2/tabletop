import {
    GameSession,
    undoableStagedSelection,
    type PresentedTransition,
    type TitlePreferences
} from '@tabletop/frontend-components'
import {
    ACTION_SPACES,
    ActionSpace,
    BALKAN_MAP,
    BUSINESS_INTERESTS,
    BalkanRailwaysPreferenceDefinition,
    BalkanRailwaysPreferences,
    BuildNothing,
    BuildTrack,
    BuyNothing,
    ChooseAction,
    ChooseOrientExpressRoute,
    HydratedChooseAction,
    KeepLoans,
    MachineState,
    PayOffLoan,
    PurchaseInterest,
    RULE_TABLES,
    buildIncome,
    buildPrice,
    buildSituation,
    cubesIn,
    hasCubeIn,
    incomeAfterRaise,
    incomeGained,
    isBuildAction,
    isCollectIncome,
    isEndGame,
    isPayInterest,
    judgeBuild,
    legalNextHexes,
    paymentLoans,
    purchaseRefusal,
    railwayAt,
    railwaysOf,
    routeContinuations,
    routePayout,
    routeRefusal,
    type BalkanRailwaysGameState,
    type BoardLookPreference,
    type BuildAction,
    type CardId,
    type HexId,
    type HydratedBalkanRailwaysGameState,
    type HydratedBalkanRailwaysPlayerState,
    type Railway
} from '@tabletop/balkan-railways'
import { ActionSource, assertExists } from '@tabletop/common'
import { TableMotion } from '$lib/animators/motion.svelte.js'
import { tableAnimator } from '$lib/animators/tableAnimator.js'
import { cardViews, type CardView } from '$lib/utils/businessInterests.js'
import { awardLines, endRanking, type AwardLine, type EndPlace } from '$lib/utils/gameEnd.js'
import {
    historyRounds,
    historyTurns,
    lineHolding,
    lineText,
    type HistoryRound
} from '$lib/utils/history.js'
import { locomotiveBoxes, type LocomotiveBox } from '$lib/utils/marginPanel.js'
import { playerCards, type PlayerCard } from '$lib/utils/players.js'
import { ACTION_LABEL, MERGE_NEEDS_TWO, buildReason } from '$lib/utils/wording.js'
import {
    MAX_STAGED_CUBES,
    TurnStageOrder,
    addCube,
    addRoutePick,
    removeLastCube,
    routePicks,
    stagedCubes,
    type TurnSelection
} from './selection.js'

export type ActionChoice = { space: ActionSpace; enabled: boolean }

export type BuildRing = { hexId: HexId; step: number }

// The build staged so far, as the band shows it, and whether the engine would take it.
export type StagedBuild = {
    action: BuildAction
    hexIds: readonly HexId[]
    limit: number
    price: number
    loansNeeded: number
    incomeGained: number
    loneApproach: boolean
    legal: boolean
    reason: string | undefined
}

export type BuyableCard = { cardId: CardId; hexId: HexId; name: string; value: number }

// A card in the cards panel, and whether the player may buy it now.
export type PanelCard = CardView & { buyable: boolean }

export type PayOffOffer = {
    income: number
    interest: number
    cash: number
    loans: number
    price: number
}

// A hex the player may press now, with the figure its ring carries.
export type BoardPick = { hexId: HexId; figure: number }

export type DrawnCube = { playerId: string; staged: boolean }

export type RouteGain = { playerId: string; amount: number }

type SessionOptions = ConstructorParameters<
    typeof GameSession<BalkanRailwaysGameState, HydratedBalkanRailwaysGameState>
>[0]

const map = BALKAN_MAP

export class BalkanRailwaysGameSession extends GameSession<
    BalkanRailwaysGameState,
    HydratedBalkanRailwaysGameState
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

    myPlayerId = $derived(this.myPlayer?.id)

    // The player's own choices, saved to their account rather than the game.
    readonly preferences: TitlePreferences<typeof BalkanRailwaysPreferences> =
        this.createPreferences(BalkanRailwaysPreferenceDefinition)

    boardLook: BoardLookPreference = $derived(this.preferences.values.boardLook)

    // It changes nothing in the game, so a save in flight does not hold it.
    toggleBoardLook() {
        this.preferences.set({ boardLook: this.boardLook === 'atlas' ? 'classic' : 'atlas' })
    }

    // Whose step it is decides which panel shows, and it stays up while a save is in flight.
    myStep = $derived(
        this.isMyTurn &&
            !this.isViewingHistory &&
            !this.gameState.result &&
            this.gameCall === undefined
    )

    // The platform drops an action applied while a save is in flight, so no control is offered
    // and nothing is staged until it lands.
    canAct = $derived(this.myStep && !this.busy)

    actingPlayerId: string | undefined = $derived(
        this.gameState.turnManager.currentTurn()?.playerId
    )

    private actingIn(state: MachineState): boolean {
        return this.myStep && this.gameState.machineState === state
    }

    choosingAction = $derived(this.actingIn(MachineState.ChoosingAction))
    building = $derived(this.actingIn(MachineState.Building))
    purchasing = $derived(this.actingIn(MachineState.Purchasing))
    choosingRoute = $derived(this.actingIn(MachineState.ChoosingOrientExpressRoute))
    payingOff = $derived(this.actingIn(MachineState.PayingOff))

    // Undo shows only when the player has something of their own turn to take back: staged
    // cubes, route picks, or the build or purchase before the pay-off step.
    undoShown = $derived(
        this.myStep &&
            (this.hasLocalSelection ||
                (this.payingOff && this.undoableAction?.playerId === this.myPlayerId))
    )

    private me(): HydratedBalkanRailwaysPlayerState {
        assertExists(this.myPlayerId, 'The table has no seat of its own')
        return this.gameState.getPlayerState(this.myPlayerId)
    }

    playerInitial(playerId: string): string {
        return this.getPlayerName(playerId).charAt(0).toUpperCase()
    }

    // The step label the acting seat is on, for the waiting view.
    actingStep: string | undefined = $derived.by(() => {
        const state = this.gameState
        switch (state.machineState) {
            case MachineState.ChoosingAction:
                return 'Choose an action'
            case MachineState.Building: {
                const playerId = this.actingPlayerId
                return playerId
                    ? ACTION_LABEL[state.getPlayerState(playerId).lastAction]
                    : undefined
            }
            case MachineState.Purchasing:
                return 'Purchase a Business Interest'
            case MachineState.ChoosingOrientExpressRoute:
                return 'Pick the Orient Express route'
            case MachineState.PayingOff:
                return 'Pay off a loan?'
            default:
                return undefined
        }
    })

    // Choosing an action: the four boxes, the one holding the player's locomotive greyed.
    actionChoices: ActionChoice[] = $derived.by(() => {
        const playerId = this.myPlayerId
        if (!this.choosingAction || playerId === undefined) {
            return []
        }
        const open = HydratedChooseAction.choosableSpaces(this.gameState, playerId)
        return ACTION_SPACES.map((space) => ({ space, enabled: open.includes(space) }))
    })

    async chooseAction(space: ActionSpace) {
        if (
            this.canAct &&
            this.actionChoices.some((choice) => choice.space === space && choice.enabled)
        ) {
            await this.applyAction(this.createPlayerAction(ChooseAction, { space }))
        }
    }

    // Building: the action chosen, and the cubes staged towards it.
    buildAction: BuildAction | undefined = $derived.by(() => {
        if (!this.building) {
            return undefined
        }
        const action = this.me().lastAction
        return isBuildAction(action) ? action : undefined
    })

    stagedHexes: readonly HexId[] = $derived(
        this.buildAction ? stagedCubes(this.turnSelection) : []
    )

    // A Merge with fewer than two railways joins nothing whatever is staged: no rings.
    mergeStalled = $derived(
        this.buildAction === ActionSpace.Merge &&
            railwaysOf(map, this.gameState.track, this.me().playerId).length <
                RULE_TABLES.mergeRailways
    )

    // Every hex the next cube may go to, with what that cube adds to the price. A Start's first
    // cube is offered in the cities and Approaches only: any railway a Start may build can be
    // staged from one of its cities.
    buildRings: BuildRing[] = $derived.by(() => {
        const action = this.buildAction
        if (!action || this.mergeStalled || this.stagedHexes.length >= MAX_STAGED_CUBES) {
            return []
        }
        const staged = this.stagedHexes
        const track = this.gameState.track
        const before = buildPrice(map, track, staged)
        return legalNextHexes(buildSituation(this.gameState, this.me().playerId), action, staged)
            .filter(
                (hexId) => staged.length > 0 || action !== ActionSpace.Start || map.isUrban(hexId)
            )
            .map((hexId) => ({ hexId, step: buildPrice(map, track, [...staged, hexId]) - before }))
    })

    stagedBuild: StagedBuild | undefined = $derived.by(() => {
        const action = this.buildAction
        if (!action) {
            return undefined
        }
        const player = this.me()
        const state = this.gameState
        const hexIds = this.stagedHexes
        const price = buildPrice(map, state.track, hexIds)
        const income = incomeGained(
            buildIncome(map, state.track, state.cards, player.playerId, action, hexIds)
        )
        const verdict = judgeBuild(buildSituation(state, player.playerId), action, hexIds)
        const reason = this.mergeStalled
            ? MERGE_NEEDS_TWO
            : verdict.legal || hexIds.length === 0
              ? undefined
              : buildReason(action, verdict.reason)
        return {
            action,
            hexIds,
            limit: state.buildLimit,
            price,
            loansNeeded: paymentLoans(player.cash, player.loans, price) ?? 0,
            incomeGained: incomeAfterRaise(
                player,
                state.supplyOf(player.playerId) - hexIds.length,
                income
            ).gained,
            loneApproach: hexIds.length === 1 && map.rule(hexIds[0]).entry === 'single-cube-start',
            legal: verdict.legal,
            reason
        }
    })

    private stageCube(hexId: HexId) {
        if (this.canAct && this.buildRings.some((ring) => ring.hexId === hexId)) {
            this.turnSelection = addCube(this.turnSelection, hexId)
        }
    }

    // Pressing the last staged cube again takes it back, as Undo does.
    private unstageLast(hexId: HexId) {
        if (this.canAct && this.stagedHexes.at(-1) === hexId) {
            this.turnSelection = removeLastCube(this.turnSelection)
        }
    }

    async buildTrack() {
        if (this.canAct && this.stagedBuild?.legal) {
            await this.applyAction(
                this.createPlayerAction(BuildTrack, { hexes: [...this.stagedBuild.hexIds] })
            )
        }
    }

    async buildNothing() {
        if (this.canAct && this.buildAction) {
            await this.applyAction(this.createPlayerAction(BuildNothing, {}))
        }
    }

    // Purchasing: every card the player may buy now, west to east as the cards are listed.
    buyableCards: BuyableCard[] = $derived.by(() => {
        if (!this.purchasing) {
            return []
        }
        const state = this.gameState
        const player = this.me()
        return BUSINESS_INTERESTS.filter(
            (card) => purchaseRefusal(map, state.track, state.cards, player, card.id) === undefined
        ).map((card) => ({
            cardId: card.id,
            hexId: card.hexId,
            name: map.nameOf(card.hexId) ?? card.id,
            value: card.value
        }))
    })

    // The cards panel: all 19, west to east, the ones the player may buy now marked.
    cards: PanelCard[] = $derived.by(() => {
        const buyable = new Set(this.buyableCards.map((card) => card.cardId))
        const state = this.gameState
        const shown = {
            track: this.motion.track(state.track),
            cards: this.motion.cards(state.cards)
        }
        return cardViews(shown).map((card) => ({
            ...card,
            buyable: buyable.has(card.cardId)
        }))
    })

    // The city of the card under the pointer, focus or last tap, marked on the map. It is the
    // viewer's own and changes nothing in the game.
    highlightedHex: HexId | undefined = $state()

    highlightCity(hexId: HexId | undefined) {
        this.highlightedHex = hexId
    }

    async purchase(cardId: CardId) {
        if (this.canAct && this.buyableCards.some((card) => card.cardId === cardId)) {
            await this.applyAction(this.createPlayerAction(PurchaseInterest, { cardId }))
        }
    }

    async purchaseNothing() {
        if (this.canAct && this.purchasing) {
            await this.applyAction(this.createPlayerAction(BuyNothing, {}))
        }
    }

    // The pay-off step: this turn's income and interest, and the money the player holds now.
    payOffOffer: PayOffOffer | undefined = $derived.by(() => {
        if (!this.payingOff) {
            return undefined
        }
        const player = this.me()
        return {
            income: this.actions.findLast(isCollectIncome)?.metadata?.amount ?? 0,
            interest: this.actions.findLast(isPayInterest)?.metadata?.interest ?? 0,
            cash: player.cash,
            loans: player.loans,
            price: RULE_TABLES.payOffPrice
        }
    })

    async payOffLoan() {
        if (this.canAct && this.payingOff) {
            await this.applyAction(this.createPlayerAction(PayOffLoan, {}))
        }
    }

    async keepLoans() {
        if (this.canAct && this.payingOff) {
            await this.applyAction(this.createPlayerAction(KeepLoans, {}))
        }
    }

    // The Orient Express route: the railways picked so far from Trieste, those that may come
    // next, and whether the picks already make a whole route.
    routePicked: Railway[] = $derived.by(() => {
        if (!this.choosingRoute) {
            return []
        }
        const track = this.gameState.track
        return routePicks(this.turnSelection).map((ref) => {
            const railway = railwayAt(map, track, ref)
            assertExists(railway, `No railway of ${ref.playerId} at ${ref.hexId}`)
            return railway
        })
    })

    routeCandidates: Railway[] = $derived(
        this.choosingRoute ? routeContinuations(map, this.gameState.track, this.routePicked) : []
    )

    routeWhole = $derived(
        this.routePicked.length > 0 && routeRefusal(map, this.routePicked) === undefined
    )

    routeGains: RouteGain[] = $derived(
        this.routeWhole
            ? routePayout(this.routePicked).map(({ playerId, amount }) => ({ playerId, amount }))
            : []
    )

    loanForgiven = $derived(this.routeWhole && this.me().loans > 0)

    pickRailway(railway: Railway) {
        const candidate = this.routeCandidates.find(
            (other) =>
                other.playerId === railway.playerId && other.hexIds.includes(railway.hexIds[0])
        )
        if (this.canAct && candidate) {
            this.turnSelection = addRoutePick(this.turnSelection, {
                playerId: candidate.playerId,
                hexId: candidate.hexIds[0]
            })
        }
    }

    // The railways that may come next, by the hexes they hold: a hex where railways meet can hold
    // two or more. None while a save is in flight.
    routeCandidatesByHex: ReadonlyMap<HexId, Railway[]> = $derived.by(() => {
        const byHex = new Map<HexId, Railway[]>()
        if (!this.canAct) {
            return byHex
        }
        for (const railway of this.routeCandidates) {
            for (const hexId of railway.hexIds) {
                byHex.set(hexId, [...(byHex.get(hexId) ?? []), railway])
            }
        }
        return byHex
    })

    // The hex whose railways the chooser offers, set by a press on a hex holding more than one.
    private chooserHex: HexId | undefined = $state()

    // The chooser beside a hex where railways meet: the hex and the railways it may pick.
    routeChoice: { hexId: HexId; railways: Railway[] } | undefined = $derived.by(() => {
        const hexId = this.chooserHex
        const railways = hexId ? this.routeCandidatesByHex.get(hexId) : undefined
        return hexId && railways && railways.length > 1 ? { hexId, railways } : undefined
    })

    // A railway picked from the chooser; the chooser closes.
    chooseRouteRailway(railway: Railway) {
        this.chooserHex = undefined
        this.pickRailway(railway)
    }

    closeRouteChooser() {
        this.chooserHex = undefined
    }

    async confirmRoute() {
        if (this.canAct && this.routeWhole) {
            const route = this.routePicked.map((railway) => ({
                playerId: railway.playerId,
                hexId: railway.hexIds[0]
            }))
            await this.applyAction(this.createPlayerAction(ChooseOrientExpressRoute, { route }))
        }
    }

    // The hexes the player may press on the map now, none while a save is in flight: the build
    // rings with each step, or the buyable cards' cities with each card's value.
    boardPicks: BoardPick[] = $derived.by(() => {
        if (!this.canAct) {
            return []
        }
        if (this.purchasing) {
            return this.buyableCards.map((card) => ({ hexId: card.hexId, figure: card.value }))
        }
        return this.buildRings.map((ring) => ({ hexId: ring.hexId, figure: ring.step }))
    })

    // Every hex the player may press now, for the phone's view to keep in sight: the rings, the
    // buyable cards' cities, or the hexes of the railways that may come next in the route.
    pickHexes: HexId[] = $derived(
        this.choosingRoute
            ? [...this.routeCandidatesByHex.keys()]
            : this.boardPicks.map((pick) => pick.hexId)
    )

    // The last staged cube, which a press takes back.
    unstageableHex: HexId | undefined = $derived(this.canAct ? this.stagedHexes.at(-1) : undefined)

    // A hex is pressed on the map: a ring stages its cube or buys its card; the last staged cube
    // is taken back.
    async pressHex(hexId: HexId) {
        if (this.choosingRoute) {
            const railways = this.routeCandidatesByHex.get(hexId) ?? []
            if (railways.length === 1) {
                this.chooseRouteRailway(railways[0])
            } else if (railways.length > 1) {
                this.chooserHex = hexId
            }
            return
        }
        if (this.purchasing) {
            const card = this.buyableCards.find((candidate) => candidate.hexId === hexId)
            if (card) {
                await this.purchase(card.cardId)
            }
            return
        }
        if (this.unstageableHex === hexId) {
            this.unstageLast(hexId)
            return
        }
        this.stageCube(hexId)
    }

    // The cubes in each hex in arrival order, the player's staged cubes after them. While a build
    // plays ahead of the state, its cubes are drawn as placed and no longer as staged.
    cubesByHex: ReadonlyMap<HexId, DrawnCube[]> = $derived.by(() => {
        const byHex = new Map<HexId, DrawnCube[]>()
        const track = this.motion.track(this.gameState.track)
        for (const hex of map.hexes) {
            const cubes = cubesIn(track, hex.id).map((cube) => ({
                playerId: cube.playerId,
                staged: false
            }))
            if (cubes.length > 0) {
                byHex.set(hex.id, cubes)
            }
        }
        const playerId = this.myPlayerId
        if (playerId !== undefined) {
            for (const hexId of this.stagedHexes) {
                if (hasCubeIn(track, hexId, playerId)) continue
                byHex.set(hexId, [...(byHex.get(hexId) ?? []), { playerId, staged: true }])
            }
        }
        return byHex
    })

    // The hexes of the viewer's own cubes, which a phone's map centres on.
    myRailwayHexes: HexId[] = $derived.by(() => {
        const playerId = this.myPlayerId
        return playerId === undefined
            ? []
            : this.gameState.track
                  .filter((cube) => cube.playerId === playerId)
                  .map((cube) => cube.hexId)
    })

    // The turn on show, by round and seat: a phone's map moves by itself again on a new one.
    turnKey: string = $derived(
        `${this.gameState.roundManager.currentRound?.number ?? 0}-${this.actingPlayerId ?? ''}`
    )

    // The margin panel: each action box with the locomotives of the players whose last action it
    // was, in turn order; a player who is out has none.
    locomotiveBoxes: LocomotiveBox[] = $derived(locomotiveBoxes(this.gameState))

    // The players panel: each player's card in turn order.
    players: PlayerCard[] = $derived(playerCards(this.gameState))

    // The end panel, from the end of the game's own record: the engine's ranking and the awards.
    private endRecord = $derived(this.actions.findLast(isEndGame)?.metadata)

    endPlaces: EndPlace[] = $derived(this.endRecord ? endRanking(this.endRecord) : [])

    awards: AwardLine[] = $derived(this.endRecord ? awardLines(this.endRecord) : [])

    // The history panel's rounds, from the actions that led to the state on show.
    historyRounds: HistoryRound[] = $derived(
        historyRounds(this.actions, (playerId) => this.getPlayerName(playerId))
    )

    // In History View, the line of the last player action on show and what it set off.
    historyLine: string | undefined = $derived.by(() => {
        if (!this.isViewingHistory) {
            return undefined
        }
        const action = this.actions.findLast((each) => each.source === ActionSource.User)
        const line = action
            ? lineHolding(
                  historyTurns(this.actions, (playerId) => this.getPlayerName(playerId)),
                  action.id
              )
            : undefined
        return line ? lineText(line) : undefined
    })
}
