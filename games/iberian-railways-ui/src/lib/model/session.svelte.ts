import {
    GameSession,
    undoableStagedSelection,
    type PresentedTransition,
    type TitlePreferences
} from '@tabletop/frontend-components'
import {
    ACTION_SPACES,
    ActionSpace,
    IBERIAN_MAP,
    BUSINESS_INTERESTS,
    IberianRailwaysPreferenceDefinition,
    IberianRailwaysPreferences,
    BuildNothing,
    BuildTrack,
    BuyNothing,
    ChooseAction,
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
    loansNeeded,
    purchaseRefusal,
    railwaysOf,
    type IberianRailwaysGameState,
    type BoardLookPreference,
    type BuildAction,
    type CardId,
    type HexId,
    type HydratedIberianRailwaysGameState,
    type HydratedIberianRailwaysPlayerState
} from '@tabletop/iberian-railways'
import { ActionSource, assertExists } from '@tabletop/common'
import { TableMotion } from '$lib/animators/motion.svelte.js'
import { tableAnimator } from '$lib/animators/tableAnimator.js'
import { actionRows, statusSeats, type ActionRow, type StatusSeat } from '$lib/utils/actionTrack.js'
import { cardViews, type CardView } from '$lib/utils/businessInterests.js'
import { awardLines, endRanking, type AwardLine, type EndPlace } from '$lib/utils/gameEnd.js'
import {
    historyTurns,
    historyTurnGroups,
    lineHolding,
    lineText,
    type HistoryTurnGroup
} from '$lib/utils/history.js'
import { playerCards, type PlayerCard } from '$lib/utils/players.js'
import { ACTION_LABEL } from '$lib/utils/wording.js'
import {
    MAX_STAGED_CUBES,
    TurnStageOrder,
    addCube,
    removeCube,
    selectCard,
    selectedCard,
    stagedCubes,
    type TurnSelection
} from './selection.js'

export type ActionChoice = { space: ActionSpace; enabled: boolean }

export type BuildRing = { hexId: HexId; step: number }

// The build staged so far, as the band shows it, and whether the engine would take it.
export type StagedBuild = {
    action: BuildAction
    hexIds: readonly HexId[]
    price: number
    loansNeeded: number
    incomeGained: number
    legal: boolean
}

export type BuyableCard = { cardId: CardId; hexId: HexId; name: string; value: number }

// The card picked for a Purchase, as the band shows it.
export type StagedPurchase = BuyableCard & { loansNeeded: number; incomeGained: number }

// A card in the Business Interests panel, whether the player may buy it now, and whether it is
// the one picked.
export type PanelCard = CardView & { buyable: boolean; selected: boolean }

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

type SessionOptions = ConstructorParameters<
    typeof GameSession<IberianRailwaysGameState, HydratedIberianRailwaysGameState>
>[0]

const map = IBERIAN_MAP

export class IberianRailwaysGameSession extends GameSession<
    IberianRailwaysGameState,
    HydratedIberianRailwaysGameState
> {
    private turnSelection: TurnSelection = $state({})

    // The live game's action count, which a newer state moves on while a change plays.
    private liveActionCount: number = $derived(this.actionTarget.state.actionCount)

    // Contract, Animation: the table's motion, played by one state-change animator added once for
    // the session's life; it moves nothing while no table is drawn.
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
    readonly preferences: TitlePreferences<typeof IberianRailwaysPreferences> =
        this.createPreferences(IberianRailwaysPreferenceDefinition)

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
    payingOff = $derived(this.actingIn(MachineState.PayingOff))

    // Undo shows only when the player has something of their own turn to take back: staged
    // cubes or a picked card, or the action chosen and not yet built or bought. It is hidden at
    // the pay-off step, where the turn's income and interest have already been paid.
    undoShown = $derived(
        this.myStep &&
            (this.hasLocalSelection ||
                ((this.building || this.purchasing) &&
                    this.undoableAction?.playerId === this.myPlayerId))
    )

    private me(): HydratedIberianRailwaysPlayerState {
        assertExists(this.myPlayerId, 'The table has no seat of its own')
        return this.gameState.getPlayerState(this.myPlayerId)
    }

    // The player at the most loans, still in until the end of their turn.
    insolvent = $derived(this.myStep && this.me().isInsolvent)

    myLoans = $derived(this.myPlayerId ? this.gameState.getPlayerState(this.myPlayerId).loans : 0)

    playerInitial(playerId: string): string {
        return this.getPlayerName(playerId).charAt(0).toUpperCase()
    }

    // The turn on show, as the status panel numbers it: one per pass round the table; once the
    // game is over, the last.
    turnNumber: number = $derived(
        this.gameState.roundManager.currentRound?.number ??
            this.actions.findLast(isEndGame)?.metadata?.round ??
            0
    )

    // The step label the acting seat is on, for the waiting view.
    actingStep: string | undefined = $derived.by(() => {
        const state = this.gameState
        switch (state.machineState) {
            case MachineState.ChoosingAction:
                return 'choosing an action'
            case MachineState.Building: {
                const playerId = this.actingPlayerId
                return playerId
                    ? `building (${ACTION_LABEL[state.getPlayerState(playerId).lastAction]})`
                    : undefined
            }
            case MachineState.Purchasing:
                return 'choosing a Business Interest'
            case MachineState.PayingOff:
                return 'deciding on a loan'
            default:
                return undefined
        }
    })

    // Choosing an action: the four spaces, the one holding the player's marker greyed.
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

    // A Merge with fewer than two railways joins nothing whatever is staged.
    mergeStalled = $derived(
        this.buildAction === ActionSpace.Merge &&
            railwaysOf(map, this.gameState.track, this.me().playerId).length <
                RULE_TABLES.mergeRailways
    )

    // Every hex the next cube may go to, with what that cube adds to the price: the engine's own
    // list; none for an insolvent player, or for a Merge that can join nothing.
    buildRings: BuildRing[] = $derived.by(() => {
        const action = this.buildAction
        if (!action || this.mergeStalled || this.stagedHexes.length >= MAX_STAGED_CUBES) {
            return []
        }
        const staged = this.stagedHexes
        const track = this.gameState.track
        const before = buildPrice(map, track, staged)
        return legalNextHexes(
            buildSituation(this.gameState, this.me().playerId),
            action,
            staged
        ).map((hexId) => ({ hexId, step: buildPrice(map, track, [...staged, hexId]) - before }))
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
        return {
            action,
            hexIds,
            price,
            loansNeeded: loansNeeded(player.cash, price),
            incomeGained: incomeAfterRaise(
                player,
                state.supplyOf(player.playerId) - hexIds.length,
                income
            ).gained,
            legal: verdict.legal
        }
    })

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

    // Purchasing: every card the player may buy now, in the panel's order.
    buyableCards: BuyableCard[] = $derived.by(() => {
        if (!this.purchasing) {
            return []
        }
        const state = this.gameState
        const player = this.me()
        const buyable = new Set(
            BUSINESS_INTERESTS.filter(
                (card) => purchaseRefusal(state.cards, player, card.id) === undefined
            ).map((card) => card.id)
        )
        return cardViews(state)
            .filter((card) => buyable.has(card.cardId))
            .map(({ cardId, hexId, name, value }) => ({ cardId, hexId, name, value }))
    })

    // The card picked, while it may still be bought, with what buying it takes and adds.
    stagedPurchase: StagedPurchase | undefined = $derived.by(() => {
        const cardId = this.purchasing ? selectedCard(this.turnSelection) : undefined
        const card = this.buyableCards.find((candidate) => candidate.cardId === cardId)
        if (!card) {
            return undefined
        }
        const state = this.gameState
        const player = this.me()
        const pays = hasCubeIn(state.track, card.hexId, player.playerId)
        return {
            ...card,
            loansNeeded: loansNeeded(player.cash, card.value),
            incomeGained: pays
                ? incomeAfterRaise(player, state.supplyOf(player.playerId), card.value).gained
                : 0
        }
    })

    pickCard(cardId: CardId) {
        if (this.canAct && this.buyableCards.some((card) => card.cardId === cardId)) {
            this.turnSelection = selectCard(this.turnSelection, cardId)
        }
    }

    async buy() {
        const cardId = this.stagedPurchase?.cardId
        if (this.canAct && cardId) {
            await this.applyAction(this.createPlayerAction(PurchaseInterest, { cardId }))
        }
    }

    async buyNothing() {
        if (this.canAct && this.purchasing) {
            await this.applyAction(this.createPlayerAction(BuyNothing, {}))
        }
    }

    // The Business Interests panel: all sixteen, the ones the player may buy now marked.
    cards: PanelCard[] = $derived.by(() => {
        const buyable = new Set(this.buyableCards.map((card) => card.cardId))
        const picked = this.stagedPurchase?.cardId
        const state = this.gameState
        const shown = {
            track: this.motion.track(state.track),
            cards: this.motion.cards(state.cards)
        }
        return cardViews(shown).map((card) => ({
            ...card,
            buyable: this.canAct && buyable.has(card.cardId),
            selected: card.cardId === picked
        }))
    })

    // The city of the card under the pointer, focus or last tap, marked on the map. It is the
    // viewer's own and changes nothing in the game.
    highlightedHex: HexId | undefined = $state()

    highlightCity(hexId: HexId | undefined) {
        this.highlightedHex = hexId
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

    // The rings and staged cubes of a build being staged, which the view zooms to; a Purchase's
    // cities are ringed at the board's own fit.
    pickHexes: HexId[] = $derived(
        this.buildAction && this.canAct
            ? [...this.buildRings.map((ring) => ring.hexId), ...this.stagedHexes]
            : []
    )

    // The staged cubes, which a press takes back.
    unstageableHexes: readonly HexId[] = $derived(this.canAct ? this.stagedHexes : [])

    // A hex is pressed on the map: a ring stages its cube or picks its card; a staged cube is
    // taken back.
    pressHex(hexId: HexId) {
        if (!this.canAct) {
            return
        }
        if (this.purchasing) {
            const card = this.buyableCards.find((candidate) => candidate.hexId === hexId)
            if (card) {
                this.pickCard(card.cardId)
            }
            return
        }
        if (this.stagedHexes.includes(hexId)) {
            this.turnSelection = removeCube(this.turnSelection, hexId)
            return
        }
        if (this.buildRings.some((ring) => ring.hexId === hexId)) {
            this.turnSelection = addCube(this.turnSelection, hexId)
        }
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
    turnKey: string = $derived(`${this.turnNumber}-${this.actingPlayerId ?? ''}`)

    // The side column: each seat in order, and each action space with the markers on it.
    statusSeats: StatusSeat[] = $derived(statusSeats(this.gameState))

    actionRows: ActionRow[] = $derived(actionRows(this.gameState))

    // The players panel: each player's card in turn order.
    players: PlayerCard[] = $derived(playerCards(this.gameState))

    // The end panel, from the end of the game's own record: the engine's ranking and the awards.
    private endRecord = $derived(this.actions.findLast(isEndGame)?.metadata)

    endPlaces: EndPlace[] = $derived(this.endRecord ? endRanking(this.endRecord) : [])

    awards: AwardLine[] = $derived(this.endRecord ? awardLines(this.endRecord) : [])

    // The turn the game ended on, from the end's own record.
    endTurn: number | undefined = $derived(this.endRecord?.round)

    // The history panel's turns, from the actions that led to the state on show.
    historyGroups: HistoryTurnGroup[] = $derived(
        historyTurnGroups(this.actions, (playerId) => this.getPlayerName(playerId))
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
