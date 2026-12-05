import {
    GameSession,
    undoableStagedSelection,
    type PresentedTransition
} from '@tabletop/frontend-components'
import {
    ActionType,
    Build,
    BuildTrack,
    CLAIMS_SET_ASIDE,
    ChooseFirstRailroad,
    ColoradoMidlandRuntime,
    DISTRICT_IDS,
    DISTRICT_VP,
    DeclineTakeover,
    FinishBuild,
    MachineState,
    PlaceClaim,
    ShutDownMine,
    StartRailroad,
    TakeOverGroup,
    citiesWithRoom,
    claimCount,
    claimName,
    coloradoBoard,
    cubesLeft,
    districtsHeld,
    isBuildTrack,
    isCloseMines,
    isEndGame,
    isScoreMines,
    emptyPositions,
    legalPlacements,
    mineClaimName,
    mineScore,
    nextClaimNumber,
    nextRefill,
    railroadsIn,
    takeoverOffer,
    totalClaims,
    unusedColourGroups,
    type CityId,
    type ColoradoMidlandGameState,
    type DistrictId,
    type HexId,
    type HydratedColoradoMidlandGameState,
    type MineOnTrack,
    type RailroadId
} from '@tabletop/colorado-midland'
import { TableMotion } from '$lib/animators/motion.svelte.js'
import { tableAnimator } from '$lib/animators/tableAnimator.js'
import { describeAction, winnerText } from '$lib/utils/describeAction.js'
import { historyRounds, type HistoryRound } from '$lib/utils/history.js'
import { PickStep } from '$lib/utils/pickFocus.js'
import { RAILROAD_ORDER } from '$lib/utils/style.js'
import { districtName } from '$lib/utils/style.js'
import {
    TurnStageOrder,
    stageAction,
    stageGroup,
    stageHex,
    stageMine,
    type StagedAction,
    type TurnSelection
} from './selection.js'

type SessionOptions = ConstructorParameters<
    typeof GameSession<ColoradoMidlandGameState, HydratedColoradoMidlandGameState>
>[0]

// A district a player holds claims of, with how many and what each prints.
export type Holding = { districtId: DistrictId; count: number; value: number }

// A district the player may place a claim of, with the name of the card it places.
export type ClaimChoice = Holding & { claimName: string }

// A hex a cube may go to now: what it costs and which railroads may place it.
export type BuildRing = { hexId: HexId; cost: number; railroadIds: RailroadId[] }

// One Mine Track position as the table shows it: the mine on it, if any, with its card's name,
// the railroads now at its district, and what it would score if the round ended now.
export type MineRow = {
    position: number
    mine: MineOnTrack | undefined
    claimName: string | undefined
    railroadIds: readonly RailroadId[]
    value: number | undefined
    scoresNow: number | undefined
    // At a round's end, what the mine scored this round, once it has stayed on the track.
    scoredThisRound: number | undefined
}

// A Replacement Order box: who refills which position, whether it is filled and whether it is
// the one being filled now.
export type ReplacementBoxView = {
    playerId: string
    position: number
    done: boolean
    current: boolean
}

// A mine closed at the round's end, with what it scored.
export type ClosedRow = {
    position: number
    playerId: string
    districtId: DistrictId
    claimName: string
    scored: number
}

// A hex the player may choose on the map, with the points a cube there costs when it costs any.
export type BoardPick = { hexId: HexId; cost: number | undefined }

// A railroad whose last cube is on the board, and the colour groups it may take over.
export type TakeoverOffer = { railroadId: RailroadId; groupIds: RailroadId[] }

// One of the player's own mines on the Mine Track, which they may shut down.
export type OwnMine = {
    mineId: string
    position: number
    districtId: DistrictId
    claimName: string
}

// A colour group's card: started (a railroad, with its cubes left and the groups it holds),
// unused, or part of the railroad that took it over. `pickable` marks a card the player may
// press now (the first railroad, a group to start or to take over); `ranOut` the railroad whose
// last cube is on the board while its placer answers the takeover.
export type RailroadCardView = {
    railroadId: RailroadId
    status: 'started' | 'unused' | 'part'
    cubesLeft: number | undefined
    groups: readonly RailroadId[]
    partOf: RailroadId | undefined
    pickable: boolean
    ranOut: boolean
}

// A seat's place at the end: its final VP, its place (tied seats share one, and the next seat
// is placed after all of them), and whether it won.
export type RankingRow = { playerId: string; vp: number; place: number; winner: boolean }

// The game's end: the round it ended after, and every seat ranked by final VP, ties in seat order.
export type GameEndView = { round: number | undefined; ranking: RankingRow[] }

// The actions a turn may choose, each with whether it may be chosen now.
export type ActionChoices = { build: boolean; start: boolean; shutDown: boolean }

const board = coloradoBoard()
const progression = ColoradoMidlandRuntime.progression

function byValueThenMapOrder(a: Holding, b: Holding): number {
    return (
        b.value - a.value || DISTRICT_IDS.indexOf(a.districtId) - DISTRICT_IDS.indexOf(b.districtId)
    )
}

export class ColoradoMidlandGameSession extends GameSession<
    ColoradoMidlandGameState,
    HydratedColoradoMidlandGameState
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

    private actingIn(...states: MachineState[]): boolean {
        return this.myStep && states.includes(this.gameState.machineState)
    }

    // Undo shows only when there is something to undo in the player's own turn: a choice staged,
    // or in a Build what it has done so far (the Build itself, a cube placed, a takeover
    // answered). It is hidden when choosing an action, in setup, on others' turns and at the end.
    undoShown = $derived(
        this.myStep &&
            (this.hasLocalSelection ||
                (this.gameState.machineState === MachineState.Building &&
                    this.undoableAction?.playerId === this.myPlayerId))
    )

    playerInitial(playerId: string): string {
        return this.getPlayerName(playerId).charAt(0).toUpperCase()
    }

    // The player whose turn is open, or who is on the clock where no turn is.
    actingPlayerId: string | undefined = $derived(
        this.gameState.turnManager.currentTurn()?.playerId ?? this.gameState.activePlayerIds[0]
    )

    // The round's First Player, who holds the Locomotive and leads the turn order.
    firstPlayerId: string | undefined = $derived(this.gameState.turnManager.turnOrder[0])

    turnOrder: readonly string[] = $derived(this.gameState.turnManager.turnOrder)

    inSetup = $derived(
        this.gameState.machineState === MachineState.ChoosingFirstRailroad ||
            this.gameState.machineState === MachineState.FillingMineTrack
    )

    choosingFirstRailroad = $derived(this.actingIn(MachineState.ChoosingFirstRailroad))
    placingClaim = $derived(
        this.actingIn(MachineState.FillingMineTrack, MachineState.ReplacingMines)
    )
    choosingAction = $derived(this.actingIn(MachineState.ChoosingAction))
    building = $derived(this.actingIn(MachineState.Building))

    // The colour groups the First Player may choose from to start the first railroad.
    firstRailroadChoices: readonly RailroadId[] = $derived(
        this.choosingFirstRailroad ? RAILROAD_ORDER : []
    )

    // The Mine Track position the next claim goes to, in setup or a refill; 0 for position 1.
    fillingPosition: number | undefined = $derived.by(() => {
        const state = this.gameState
        if (state.machineState === MachineState.ReplacingMines) {
            return nextRefill(state)?.position
        }
        if (state.machineState === MachineState.FillingMineTrack) {
            return emptyPositions(state.mineTrack)[0]
        }
        return undefined
    })

    // The districts the acting player holds claims of, highest value first, while they place one.
    claimChoices: ClaimChoice[] = $derived.by(() => {
        const playerId = this.myPlayerId
        if (!this.placingClaim || playerId === undefined) {
            return []
        }
        return this.claimChoicesOf(playerId)
    })

    // A player's Holdings as claims to place, each named by the card it places: the next of its
    // district's cards.
    private claimChoicesOf(playerId: string): ClaimChoice[] {
        const { mineTrack, discards } = this.gameState
        return this.holdingsOf(playerId).map((holding) => ({
            ...holding,
            claimName: claimName(
                holding.districtId,
                nextClaimNumber(mineTrack, discards, holding.districtId)
            )
        }))
    }

    // A player's Holdings: each district they hold, with the count, highest value first.
    holdingsOf(playerId: string): Holding[] {
        const holdings = this.gameState.getPlayerState(playerId).holdings
        return districtsHeld(holdings)
            .map((districtId) => ({
                districtId,
                count: claimCount(holdings, districtId),
                value: DISTRICT_VP[districtId]
            }))
            .toSorted(byValueThenMapOrder)
    }

    totalHoldings(playerId: string): number {
        return totalClaims(this.gameState.getPlayerState(playerId).holdings)
    }

    minesOnTrack(playerId: string): number {
        return this.gameState.mineTrack.filter((mine) => mine?.playerId === playerId).length
    }

    // The three actions of a turn, each with whether the engine offers it now.
    actionChoices: ActionChoices | undefined = $derived.by(() => {
        if (!this.choosingAction) {
            return undefined
        }
        const valid = this.validActionTypes
        return {
            build: valid.includes(ActionType.Build),
            start: valid.includes(ActionType.StartRailroad),
            shutDown: valid.includes(ActionType.ShutDownMine)
        }
    })

    // The action staged by its first press: starting a railroad or shutting a mine down.
    stagedAction: StagedAction | undefined = $derived(
        this.choosingAction ? this.turnSelection.action?.value : undefined
    )

    async chooseBuild() {
        if (this.canAct && this.actionChoices?.build) {
            await this.applyAction(this.createPlayerAction(Build, {}))
        }
    }

    chooseStart() {
        if (this.canAct && this.actionChoices?.start) {
            this.turnSelection = stageAction(this.turnSelection, 'start')
        }
    }

    chooseShutDown() {
        if (this.canAct && this.actionChoices?.shutDown) {
            this.turnSelection = stageAction(this.turnSelection, 'shutDown')
        }
    }

    // Starting a railroad: the unused colour groups, then the cities with room for the one chosen.
    startGroups: RailroadId[] = $derived(
        this.stagedAction === 'start' ? unusedColourGroups(this.gameState.railroads) : []
    )

    stagedGroup: RailroadId | undefined = $derived(
        this.stagedAction === 'start' ? this.turnSelection.group?.value : undefined
    )

    chooseStartGroup(groupId: RailroadId) {
        if (this.canAct && this.startGroups.includes(groupId)) {
            this.turnSelection = stageGroup(this.turnSelection, groupId)
        }
    }

    // The cities a started railroad may stand in, by their hexes; none while a save is in flight.
    private startCities: CityId[] = $derived(
        this.canAct && this.stagedGroup !== undefined
            ? citiesWithRoom(board, this.gameState.track)
            : []
    )

    private async startAt(cityId: CityId) {
        const groupId = this.stagedGroup
        if (this.canAct && groupId !== undefined && this.startCities.includes(cityId)) {
            await this.applyAction(this.createPlayerAction(StartRailroad, { groupId, cityId }))
        }
    }

    // Shutting a mine down: the player's own mines, then their Holdings for the replacement.
    ownMines: OwnMine[] = $derived.by(() => {
        const playerId = this.myPlayerId
        if (this.stagedAction !== 'shutDown' || playerId === undefined) {
            return []
        }
        return this.gameState.mineTrack.flatMap((mine, position): OwnMine[] =>
            mine?.playerId === playerId
                ? [
                      {
                          mineId: mine.mineId,
                          position,
                          districtId: mine.districtId,
                          claimName: mineClaimName(mine)
                      }
                  ]
                : []
        )
    })

    stagedMine: OwnMine | undefined = $derived(
        this.ownMines.find((mine) => mine.mineId === this.turnSelection.mine?.value)
    )

    // The districts the replacement may come from.
    replacementChoices: ClaimChoice[] = $derived(
        this.stagedMine && this.myPlayerId ? this.claimChoicesOf(this.myPlayerId) : []
    )

    // A mine is chosen: its replacement comes next, or, with empty Holdings, it goes at once.
    async chooseMineToShut(mineId: string) {
        const playerId = this.myPlayerId
        if (!this.canAct || playerId === undefined) {
            return
        }
        if (!this.ownMines.some((mine) => mine.mineId === mineId)) {
            return
        }
        if (this.totalHoldings(playerId) === 0) {
            await this.applyAction(this.createPlayerAction(ShutDownMine, { mineId }))
            return
        }
        this.turnSelection = stageMine(this.turnSelection, mineId)
    }

    async chooseReplacement(districtId: DistrictId) {
        const mine = this.stagedMine
        if (
            this.canAct &&
            mine &&
            this.replacementChoices.some((choice) => choice.districtId === districtId)
        ) {
            await this.applyAction(
                this.createPlayerAction(ShutDownMine, {
                    mineId: mine.mineId,
                    replacementDistrictId: districtId
                })
            )
        }
    }

    pointsLeft: number | undefined = $derived(this.gameState.building?.pointsLeft)

    // A railroad's last cube is on the board and its placer answers at once: take over an unused
    // colour group, or none.
    takeover: TakeoverOffer | undefined = $derived.by(() => {
        if (!this.building) {
            return undefined
        }
        const railroadId = takeoverOffer(this.gameState)
        return railroadId === undefined
            ? undefined
            : { railroadId, groupIds: unusedColourGroups(this.gameState.railroads) }
    })

    async takeOver(groupId: RailroadId) {
        if (this.canAct && this.takeover?.groupIds.includes(groupId)) {
            await this.applyAction(this.createPlayerAction(TakeOverGroup, { groupId }))
        }
    }

    async declineTakeover() {
        if (this.canAct && this.takeover) {
            await this.applyAction(this.createPlayerAction(DeclineTakeover, {}))
        }
    }

    // Points are left and nothing fits: the builder finishes the Build, or undoes first.
    nothingFits: boolean = $derived(
        this.building && this.validActionTypes.includes(ActionType.FinishBuild)
    )

    async finishBuild() {
        if (this.canAct && this.nothingFits) {
            await this.applyAction(this.createPlayerAction(FinishBuild, {}))
        }
    }

    // The latest Big Bonus of the turn's Build: the district and who it paid, "Georgetown: Tovah".
    bigBonus: { districtName: string; playerIds: string[] } | undefined = $derived.by(() => {
        if (this.gameState.machineState !== MachineState.Building) {
            return undefined
        }
        for (const action of this.actions.toReversed()) {
            if (action.type === ActionType.Build) {
                return undefined
            }
            if (isBuildTrack(action) && action.metadata && action.metadata.bigBonusPayees.length) {
                const districtId = board.districtIn(action.hexId)
                return districtId === undefined
                    ? undefined
                    : {
                          districtName: districtName(districtId),
                          playerIds: action.metadata.bigBonusPayees
                      }
            }
        }
        return undefined
    })

    // Where a cube may go now, with its cost and the railroads that may place it there; none
    // while a save is in flight or a takeover waits for an answer.
    buildRings: BuildRing[] = $derived.by(() => {
        const pointsLeft = this.pointsLeft
        if (
            !this.canAct ||
            !this.building ||
            pointsLeft === undefined ||
            !this.validActionTypes.includes(ActionType.BuildTrack)
        ) {
            return []
        }
        const rings = new Map<HexId, BuildRing>()
        for (const placement of legalPlacements(board, this.gameState, pointsLeft)) {
            const ring = rings.get(placement.hexId) ?? {
                hexId: placement.hexId,
                cost: placement.cost,
                railroadIds: []
            }
            ring.railroadIds.push(placement.railroadId)
            rings.set(placement.hexId, ring)
        }
        return [...rings.values()]
    })

    // The hex whose railroad the player is choosing in the popup beside it.
    private stagedHex: HexId | undefined = $derived(
        this.building ? this.turnSelection.hex?.value : undefined
    )

    // The ring the railroad popup offers, while a hex several railroads may enter is chosen.
    popupRing: BuildRing | undefined = $derived(
        this.buildRings.find((ring) => ring.hexId === this.stagedHex)
    )

    // The map step the acting player is in, kept through a save in flight; and the hexes they may
    // pick in it now, none while a save is in flight.
    pickStep: PickStep | undefined = $derived(
        this.building ? PickStep.Build : this.stagedGroup !== undefined ? PickStep.Start : undefined
    )

    // The hexes the player may choose on the map now, each with its cost tag.
    boardPicks: BoardPick[] = $derived([
        ...this.buildRings.map((ring) => ({ hexId: ring.hexId, cost: ring.cost })),
        ...this.startCities.map((cityId) => ({ hexId: board.cityHexId(cityId), cost: undefined }))
    ])

    picks: HexId[] = $derived(this.boardPicks.map((pick) => pick.hexId))

    // A pick on the map is pressed: a city to start the railroad in, or a hex to build to.
    async chooseHex(hexId: HexId) {
        const cityId = board.cityIn(hexId)
        if (this.stagedGroup !== undefined && cityId !== undefined) {
            await this.startAt(cityId)
            return
        }
        await this.buildTrack(hexId)
    }

    // A ringed hex is chosen: one railroad may go there, so its cube is placed; several, so the
    // popup beside the hex asks which.
    async buildTrack(hexId: HexId) {
        const ring = this.buildRings.find((candidate) => candidate.hexId === hexId)
        if (!this.canAct || !ring) {
            return
        }
        const [only, ...others] = ring.railroadIds
        if (others.length === 0) {
            await this.placeCube(only, hexId)
            return
        }
        this.turnSelection = stageHex(this.turnSelection, hexId)
    }

    // The popup's choice: that railroad's cube goes to the hex.
    async chooseRailroad(railroadId: RailroadId) {
        const ring = this.popupRing
        if (this.canAct && ring?.railroadIds.includes(railroadId)) {
            await this.placeCube(railroadId, ring.hexId)
        }
    }

    private async placeCube(railroadId: RailroadId, hexId: HexId) {
        await this.applyAction(this.createPlayerAction(BuildTrack, { railroadId, hexId }))
    }

    // The colour groups the player may press on the railroad cards now: the six for the first
    // railroad, the unused ones to start a railroad, or those a takeover may take.
    private pickableGroups: readonly RailroadId[] = $derived.by(() => {
        if (!this.canAct) {
            return []
        }
        if (this.choosingFirstRailroad) {
            return this.firstRailroadChoices
        }
        if (this.takeover) {
            return this.takeover.groupIds
        }
        return this.stagedGroup === undefined ? this.startGroups : []
    })

    // A card a colour group, in the groups' order.
    railroadCards: RailroadCardView[] = $derived.by(() => {
        const { railroads, track } = this.gameState
        return RAILROAD_ORDER.map((railroadId): RailroadCardView => {
            const started = railroads.find((railroad) => railroad.id === railroadId)
            const owner = railroads.find((railroad) => railroad.groups.includes(railroadId))
            return {
                railroadId,
                status: started ? 'started' : owner ? 'part' : 'unused',
                cubesLeft: started ? cubesLeft(track, started) : undefined,
                groups: started ? started.groups : [],
                partOf: started ? undefined : owner?.id,
                pickable: this.pickableGroups.includes(railroadId),
                ranOut: this.takeover?.railroadId === railroadId
            }
        })
    })

    // A card pressed: the step's own choice of that colour group.
    async chooseRailroadCard(railroadId: RailroadId) {
        if (!this.pickableGroups.includes(railroadId)) {
            return
        }
        if (this.choosingFirstRailroad) {
            await this.chooseFirstRailroad(railroadId)
        } else if (this.takeover) {
            await this.takeOver(railroadId)
        } else {
            this.chooseStartGroup(railroadId)
        }
    }

    // A seat's victory points, the true total.
    vpOf(playerId: string): number {
        return this.gameState.getPlayerState(playerId).vp
    }

    // The round's end, while the closed mines' owners refill: this round's scoring and closing,
    // read from their records.
    private roundEndActions = $derived.by(() => {
        if (this.gameState.machineState !== MachineState.ReplacingMines) {
            return undefined
        }
        const scoring = this.actions.findLast(isScoreMines)
        const closing = this.actions.findLast(isCloseMines)
        return scoring?.metadata && closing?.metadata
            ? { scores: scoring.metadata.scores, closed: closing.metadata.closed }
            : undefined
    })

    // Each mine's score this round, by its card: a district's card is on the track once at most.
    private scoredThisRound: ReadonlyMap<string, number> = $derived(
        new Map(
            (this.roundEndActions?.scores ?? []).map((score) => [
                `${score.districtId}:${score.claimNumber}`,
                score.vp
            ])
        )
    )

    // The mines closed this round, in closing order, with what each scored.
    closedThisRound: ClosedRow[] = $derived(
        (this.roundEndActions?.closed ?? []).map((mine) => ({
            position: mine.position,
            playerId: mine.playerId,
            districtId: mine.districtId,
            claimName: mineClaimName(mine),
            scored: this.scoredThisRound.get(`${mine.districtId}:${mine.claimNumber}`) ?? 0
        }))
    )

    // The Replacement Order at the round's end, the box being filled ringed.
    replacementBoxes: ReplacementBoxView[] = $derived.by(() => {
        if (this.gameState.machineState !== MachineState.ReplacingMines) {
            return []
        }
        const current = nextRefill(this.gameState)
        return this.gameState.replacementOrder.map((box) => ({
            playerId: box.playerId,
            position: box.position,
            done: this.gameState.mineTrack[box.position] !== null,
            current: current?.position === box.position
        }))
    })

    // Every Mine Track position, top first.
    mineRows: MineRow[] = $derived.by(() => {
        const track = this.gameState.track
        return this.gameState.mineTrack.map((position, index): MineRow => {
            if (position === null) {
                return {
                    position: index,
                    mine: undefined,
                    claimName: undefined,
                    railroadIds: [],
                    value: undefined,
                    scoresNow: undefined,
                    scoredThisRound: undefined
                }
            }
            return {
                position: index,
                mine: position,
                claimName: mineClaimName(position),
                railroadIds: railroadsIn(track, board.districtHexId(position.districtId)),
                value: DISTRICT_VP[position.districtId],
                scoresNow: mineScore(board, track, position.districtId),
                scoredThisRound: this.scoredThisRound.get(
                    `${position.districtId}:${position.claimNumber}`
                )
            }
        })
    })

    // The status block's line: setup, then the round and the nearest end condition, and once the
    // game has ended, its last round, "final".
    progressLine: string = $derived.by(() => {
        if (this.inSetup) {
            return 'Setup'
        }
        const lastRound = this.actions.findLast(isEndGame)?.metadata?.round
        if (this.gameState.result !== undefined && lastRound !== undefined) {
            return `Round ${lastRound} · final`
        }
        return progression.progress(this.gameState).label
    })

    // What the table waits for, for everyone but the player acting.
    waitingLine: string = $derived.by(() => {
        const playerId = this.actingPlayerId
        if (playerId === undefined || this.gameState.result !== undefined) {
            return ''
        }
        const name = this.getPlayerName(playerId)
        const position = this.fillingPosition
        switch (this.gameState.machineState) {
            case MachineState.ChoosingFirstRailroad:
                return `${name} is choosing the first railroad`
            case MachineState.FillingMineTrack:
            case MachineState.ReplacingMines:
                return position === undefined
                    ? `${name} is placing a claim`
                    : `${name} is placing a claim · position ${position + 1}`
            case MachineState.ChoosingAction:
                return `${name} is choosing an action`
            case MachineState.Building:
                return this.pointsLeft === undefined
                    ? `${name} is building track`
                    : `${name} is building track: ${this.pointsLeft} ${this.pointsLeft === 1 ? 'point' : 'points'} left`
            default:
                return ''
        }
    })

    // Who won, once the game is over: "Rhys wins", or "Rhys and Imre share the win".
    winnerLine: string = $derived.by(() => {
        const names = this.gameState.winningPlayerIds.map((playerId) =>
            this.getPlayerName(playerId)
        )
        if (this.gameState.result === undefined || names.length === 0) {
            return ''
        }
        return winnerText(names)
    })

    // The end panel's figures, once the game has ended by its own rules (not called).
    gameEnd: GameEndView | undefined = $derived.by(() => {
        const state = this.gameState
        if (state.result === undefined || this.gameCall !== undefined) {
            return undefined
        }
        const byVp = state.players
            .map((player) => ({ playerId: player.playerId, vp: player.vp }))
            .toSorted((a, b) => b.vp - a.vp)
        return {
            round: this.actions.findLast(isEndGame)?.metadata?.round,
            ranking: byVp.map((row) => ({
                ...row,
                place: byVp.findIndex((other) => other.vp === row.vp) + 1,
                winner: state.winningPlayerIds.includes(row.playerId)
            }))
        }
    })

    // The History tab's rounds, oldest first, as play went.
    historyRounds: HistoryRound[] = $derived(
        historyRounds(
            this.actions.toSorted((a, b) => (a.index ?? 0) - (b.index ?? 0)),
            (playerId) => this.getPlayerName(playerId)
        )
    )

    // What the action on show in History View did.
    shownActionLine: string = $derived(
        this.isViewingHistory && this.currentAction
            ? describeAction(this.currentAction, (playerId) => this.getPlayerName(playerId))
            : ''
    )

    readonly setAsideCount = CLAIMS_SET_ASIDE
    discardCount: number = $derived(totalClaims(this.gameState.discards))

    async chooseFirstRailroad(railroadId: RailroadId) {
        if (this.canAct && this.firstRailroadChoices.includes(railroadId)) {
            await this.applyAction(this.createPlayerAction(ChooseFirstRailroad, { railroadId }))
        }
    }

    async placeClaim(districtId: DistrictId) {
        if (this.canAct && this.claimChoices.some((choice) => choice.districtId === districtId)) {
            await this.applyAction(this.createPlayerAction(PlaceClaim, { districtId }))
        }
    }
}
