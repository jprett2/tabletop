import { GameSession, undoableStagedSelection } from '@tabletop/frontend-components'
import {
    ActionType,
    BuildTrack,
    CLAIMS_SET_ASIDE,
    ChooseFirstRailroad,
    ColoradoMidlandRuntime,
    DISTRICT_IDS,
    DISTRICT_VP,
    MachineState,
    PlaceClaim,
    claimCount,
    coloradoBoard,
    districtsHeld,
    emptyPositions,
    legalPlacements,
    mineClaimName,
    mineScore,
    nextRefill,
    railroadsIn,
    totalClaims,
    type ColoradoMidlandGameState,
    type DistrictId,
    type HexId,
    type HydratedColoradoMidlandGameState,
    type MineOnTrack,
    type RailroadId
} from '@tabletop/colorado-midland'
import { PickStep } from '$lib/utils/pickFocus.js'
import { RAILROAD_ORDER } from '$lib/utils/style.js'
import { TurnStageOrder, stageHex, type TurnSelection } from './selection.js'

type SessionOptions = ConstructorParameters<
    typeof GameSession<ColoradoMidlandGameState, HydratedColoradoMidlandGameState>
>[0]

// A district the player may place a claim of, with how many they hold and what each prints.
export type ClaimChoice = { districtId: DistrictId; count: number; value: number }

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
}

// A hex the player may choose on the map, with the points a cube there costs when it costs any.
export type BoardPick = { hexId: HexId; cost: number | undefined }

// The actions a turn may choose, each with whether it may be chosen now.
export type ActionChoices = { build: boolean; start: boolean; shutDown: boolean }

const board = coloradoBoard()
const progression = ColoradoMidlandRuntime.progression

function byValueThenMapOrder(a: ClaimChoice, b: ClaimChoice): number {
    return (
        b.value - a.value || DISTRICT_IDS.indexOf(a.districtId) - DISTRICT_IDS.indexOf(b.districtId)
    )
}

export class ColoradoMidlandGameSession extends GameSession<
    ColoradoMidlandGameState,
    HydratedColoradoMidlandGameState
> {
    private turnSelection: TurnSelection = $state({})

    constructor(options: SessionOptions) {
        super(options)
        this.localSelections.register(
            undoableStagedSelection(
                TurnStageOrder,
                () => this.turnSelection,
                (selection) => (this.turnSelection = selection)
            )
        )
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
        return this.holdingsOf(playerId)
    })

    // A player's Holdings: each district they hold, with the count, highest value first.
    holdingsOf(playerId: string): ClaimChoice[] {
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

    pointsLeft: number | undefined = $derived(this.gameState.building?.pointsLeft)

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
    pickStep: PickStep | undefined = $derived(this.building ? PickStep.Build : undefined)

    // The hexes the player may choose on the map now, each with its cost tag.
    boardPicks: BoardPick[] = $derived(
        this.buildRings.map((ring) => ({ hexId: ring.hexId, cost: ring.cost }))
    )

    picks: HexId[] = $derived(this.boardPicks.map((pick) => pick.hexId))

    // A pick on the map is pressed.
    async chooseHex(hexId: HexId) {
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
                    scoresNow: undefined
                }
            }
            return {
                position: index,
                mine: position,
                claimName: mineClaimName(position),
                railroadIds: railroadsIn(track, board.districtHexId(position.districtId)),
                value: DISTRICT_VP[position.districtId],
                scoresNow: mineScore(board, track, position.districtId)
            }
        })
    })

    // The status block's line: setup, then the round and the nearest end condition.
    progressLine: string = $derived(
        this.inSetup ? 'Setup' : progression.progress(this.gameState).label
    )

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
        if (names.length === 1) {
            return `${names[0]} wins`
        }
        return `${names.slice(0, -1).join(', ')} and ${names.at(-1)} share the win`
    })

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
