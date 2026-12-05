import { GameSession } from '@tabletop/frontend-components'
import {
    ActionType,
    BUILD_LIMIT,
    BuildTrack,
    BuyShares,
    ChooseBuild,
    EMPTY_BOXES_TO_END,
    EndBuild,
    MachineState,
    OVER_LIMIT_PENALTY,
    SellShare,
    StartRailroad,
    boardMap,
    buildableRailroads,
    emptyBoxCount,
    everyRailroad,
    isBuildTrack,
    isChooseBuild,
    isEndGame,
    legalPlacements,
    mayBuy,
    purpleCities,
    railroadsIn,
    rankBySeatFromLocomotive,
    roundNumber,
    scoreOf,
    sellableRailroads,
    startCities,
    startIsForced,
    startableRailroads,
    stockLimit,
    trackCount,
    type BoardMap,
    type CityId,
    type HexId,
    type HydratedSncfGameState,
    type PurchaseCount,
    type RailroadId,
    type SncfProjectedState
} from '@tabletop/sncf'
import { layoutOf, type BoardLayout } from '$lib/utils/boardLayout.js'
import { RAILROAD_ORDER } from '$lib/utils/style.js'

type SessionOptions = ConstructorParameters<
    typeof GameSession<SncfProjectedState, HydratedSncfGameState>
>[0]

// A colour the player holds, with how many and whether a sale of it is offered now.
export type SellChoice = { railroadId: RailroadId; count: number; sellable: boolean }

// A railroad in the buy row: whether one or two of its shares may be bought now, and whether it is
// the colour just sold.
export type BuyChoice = { railroadId: RailroadId; one: boolean; two: boolean; sold: boolean }

// The open build's latest track: where it went, what it gained, and the building railroad's points
// after it.
export type LastTrack = { hexId: HexId; pointsGained: number; railroadPoints: number }

// A railroad's row in the Railroads panel: its points, the cubes in its box and on the map, whether
// the player may build it now (gold), and whether it is the railroad being built (ink).
export type RailroadRow = {
    railroadId: RailroadId
    points: number
    box: number
    onMap: number
    buildable: boolean
    building: boolean
}

// A seat's final score, and the points it lost for the shares it held over the limit.
export type EndScore = { score: number; penalty: number }

// A seat's place at the end: its rank, final score and what the limit cost it.
export type EndRow = { playerId: string; rank: number; score: number; penalty: number }

// The end: the winner and their score, the seats they tied with, and every seat ranked.
export type EndSummary = { winnerId: string; score: number; tiedWith: string[]; rows: EndRow[] }

// A cell of the points track and the railroads whose points it shows.
export type PointsCell = { value: number; railroadIds: RailroadId[] }

// The points track reaches at least 30, and further when a railroad passes it.
export const POINTS_TRACK_END = 30

export class SncfGameSession extends GameSession<SncfProjectedState, HydratedSncfGameState> {
    constructor(options: SessionOptions) {
        super(options)
    }

    myPlayerId: string | undefined = $derived(this.myPlayer?.id)

    // Whose step it is decides which panel shows, and it stays up while a save is in flight. A
    // finished or called game has no step left, even in a hotseat game where every turn is yours.
    private myStep = $derived(
        this.isMyTurn &&
            !this.isViewingHistory &&
            !this.gameState.result &&
            this.gameCall === undefined
    )

    // The platform drops an action applied while a save is in flight, so no control is offered
    // until it lands.
    canAct = $derived(this.myStep && !this.busy)

    private actingIn(state: MachineState): boolean {
        return this.myStep && this.gameState.machineState === state
    }

    choosingAction = $derived(this.actingIn(MachineState.ChoosingAction))
    building = $derived(this.actingIn(MachineState.Building))
    buying = $derived(this.actingIn(MachineState.Buying))

    // The map the state names, and how it is drawn.
    board: BoardMap = $derived(boardMap(this.gameState.mapId))
    layout: BoardLayout = $derived(layoutOf(this.board))

    // The railroads the player may start now (Germany), in railroad order.
    startChoices: readonly RailroadId[] = $derived(
        this.choosingAction && this.validActionTypes.includes(ActionType.StartRailroad)
            ? startableRailroads(this.gameState)
            : []
    )

    // The Locomotive's first turn on Germany: a start is the only action offered.
    startOnly: boolean = $derived(this.startChoices.length > 0 && startIsForced(this.gameState))

    // The railroad picked to start, and how many actions the game had then: the pick lives only in
    // this client, within the choice it was made in, and lapses once any action lands.
    private picked = $state<{ railroadId: RailroadId; at: number } | undefined>()

    // The railroad the player picked to start, while that pick still stands.
    startPick: RailroadId | undefined = $derived(
        this.picked !== undefined &&
            this.picked.at === this.actions.length &&
            this.startChoices.includes(this.picked.railroadId)
            ? this.picked.railroadId
            : undefined
    )

    starting: boolean = $derived(this.startPick !== undefined)

    // Undo shows only when there is something to undo in the player's own turn: the railroad
    // picked and the track placed in a build, a sale awaiting its buy, or a railroad picked to
    // start. It is hidden when choosing an action, on others' turns and at the end.
    undoShown = $derived(
        ((this.building || this.buying) && this.undoableAction?.playerId === this.myPlayerId) ||
            this.starting
    )

    // The band over the action choice.
    choicePrompt: string = $derived(
        this.startOnly
            ? 'Start a railroad'
            : this.startChoices.length > 0
              ? 'Start a railroad, Build, or Sell and buy'
              : 'Build, or Sell and buy'
    )

    pickStart(railroadId: RailroadId) {
        if (this.canAct && this.startChoices.includes(railroadId)) {
            this.picked = { railroadId, at: this.actions.length }
        }
    }

    // Undo: a railroad picked to start is only this client's, so taking it back sends nothing;
    // anything else goes back through the session's own undo.
    async takeBack() {
        if (this.starting) {
            this.picked = undefined
            return
        }
        await this.undo()
    }

    // The hexes of the cities the picked railroad may start in; none while a save is in flight.
    startHexes: HexId[] = $derived(
        this.canAct && this.startPick !== undefined
            ? startCities(this.board, this.gameState.track).map((cityId) =>
                  this.board.cityHexId(cityId)
              )
            : []
    )

    async startRailroad(cityId: CityId) {
        const railroadId = this.startPick
        if (
            this.canAct &&
            railroadId !== undefined &&
            this.startHexes.includes(this.board.cityHexId(cityId))
        ) {
            this.picked = undefined
            await this.applyAction(this.createPlayerAction(StartRailroad, { railroadId, cityId }))
        }
    }

    playerInitial(playerId: string): string {
        return this.getPlayerName(playerId).charAt(0).toUpperCase()
    }

    // The seat whose turn is open, or who is on the clock where no turn is.
    actingPlayerId: string | undefined = $derived(
        this.gameState.turnManager.currentTurn()?.playerId ?? this.gameState.activePlayerIds[0]
    )

    // Seat order from the Locomotive's seat.
    turnOrder: readonly string[] = $derived(this.gameState.turnManager.turnOrder)

    // A seat's share count: public, from the stored count, never from its holdings.
    shareCountOf(playerId: string): number {
        return this.gameState.getPlayerState(playerId).shareCount
    }

    // The game is over: every seat's holdings are revealed.
    gameOver: boolean = $derived(this.gameState.result !== undefined)

    // A seat's holdings by railroad, as the table may show them: the player's own, and every seat's
    // once the game is over. Another seat's are never read before the end, even where the state
    // holds them (a hotseat game keeps every seat's).
    holdingsOf(playerId: string): Readonly<Record<RailroadId, number>> | undefined {
        if (playerId !== this.myPlayerId && !this.gameOver) {
            return undefined
        }
        const shares = this.gameState.getPlayerState(playerId).shares
        if (shares === undefined) {
            return undefined
        }
        const held = everyRailroad(0)
        for (const railroadId of RAILROAD_ORDER) {
            held[railroadId] = shares[railroadId] ?? 0
        }
        return held
    }

    // The player's own holdings by railroad, read from their own shares, which their view shows.
    myShares: Readonly<Record<RailroadId, number>> | undefined = $derived(
        this.myPlayerId === undefined ? undefined : this.holdingsOf(this.myPlayerId)
    )

    stockLimit: number = $derived(stockLimit(this.gameState.players.length))

    // Each seat's final score and the points the stock limit took from it, from the end's record.
    endScores: ReadonlyMap<string, EndScore> = $derived.by(() => {
        const ended = this.gameOver ? this.actions.findLast(isEndGame)?.metadata : undefined
        return new Map(
            (ended?.scores ?? []).map(({ playerId, score, overLimit }) => [
                playerId,
                { score, penalty: overLimit * OVER_LIMIT_PENALTY }
            ])
        )
    })

    // The end panel: every seat ranked by its final score, the winner first (a tie goes to the seat
    // the end chose), with what the limit cost it; and the seats the winner tied with.
    endSummary: EndSummary | undefined = $derived.by(() => {
        const ended = this.gameOver ? this.actions.findLast(isEndGame)?.metadata : undefined
        const winnerId = ended?.winningPlayerIds[0]
        const winner = winnerId === undefined ? undefined : this.endScores.get(winnerId)
        if (!ended || winnerId === undefined || !winner) {
            return undefined
        }
        const scores = Object.fromEntries(
            ended.scores.map(({ playerId, score }) => [playerId, score])
        )
        const ranked = rankBySeatFromLocomotive(this.gameState, scores)
        const rows = [winnerId, ...ranked.filter((playerId) => playerId !== winnerId)].map(
            (playerId, index) => ({
                playerId,
                rank: index + 1,
                score: this.endScores.get(playerId)?.score ?? 0,
                penalty: this.endScores.get(playerId)?.penalty ?? 0
            })
        )
        return {
            winnerId,
            score: winner.score,
            tiedWith: rows
                .filter((row) => row.playerId !== winnerId && row.score === winner.score)
                .map((row) => row.playerId),
            rows
        }
    })

    // What the player's holdings score now, from their own shares only.
    myScore: number | undefined = $derived(
        this.myPlayerId !== undefined && this.myShares !== undefined
            ? scoreOf(this.gameState, this.myPlayerId)
            : undefined
    )

    // The railroads the player may pick to build now, in railroad order.
    buildChoices: readonly RailroadId[] = $derived(
        this.choosingAction &&
            !this.starting &&
            this.validActionTypes.includes(ActionType.ChooseBuild)
            ? buildableRailroads(this.board, this.gameState)
            : []
    )

    // The colours the player holds, each with its count and whether its sale is offered now; none
    // while a railroad is picked to start, or on a turn that must be a start.
    sellChoices: SellChoice[] = $derived.by(() => {
        const playerId = this.myPlayerId
        const shares = this.myShares
        if (
            !this.choosingAction ||
            this.starting ||
            this.startOnly ||
            playerId === undefined ||
            shares === undefined
        ) {
            return []
        }
        const offered = this.validActionTypes.includes(ActionType.SellShare)
            ? sellableRailroads(this.gameState, playerId)
            : []
        return RAILROAD_ORDER.filter((railroadId) => shares[railroadId] > 0).map((railroadId) => ({
            railroadId,
            count: shares[railroadId],
            sellable: offered.includes(railroadId)
        }))
    })

    async chooseBuild(railroadId: RailroadId) {
        if (this.canAct && this.buildChoices.includes(railroadId)) {
            await this.applyAction(this.createPlayerAction(ChooseBuild, { railroadId }))
        }
    }

    async sellShare(railroadId: RailroadId) {
        if (
            this.canAct &&
            this.sellChoices.some((choice) => choice.railroadId === railroadId && choice.sellable)
        ) {
            await this.applyAction(this.createPlayerAction(SellShare, { railroadId }))
        }
    }

    // The railroad being built this turn, which everyone sees.
    buildingRailroadId: RailroadId | undefined = $derived(this.gameState.building?.railroadId)

    // How many more track the build may place before it finishes by itself.
    trackLeft: number | undefined = $derived(
        this.gameState.building ? BUILD_LIMIT - this.gameState.building.placed : undefined
    )

    // The hexes the building railroad may enter now; none while a save is in flight.
    legalHexes: HexId[] = $derived.by(() => {
        const railroadId = this.buildingRailroadId
        if (
            !this.canAct ||
            !this.building ||
            railroadId === undefined ||
            !this.validActionTypes.includes(ActionType.BuildTrack)
        ) {
            return []
        }
        return legalPlacements(this.board, this.gameState, railroadId)
    })

    // "End build" is offered from the first track on.
    canEndBuild: boolean = $derived(
        this.building && this.validActionTypes.includes(ActionType.EndBuild)
    )

    // The open build's latest track, from the actions since its railroad was picked, shown to the
    // builder in their own build.
    lastTrack: LastTrack | undefined = $derived.by(() => {
        if (!this.building) {
            return undefined
        }
        for (const action of this.actions.toReversed()) {
            if (isChooseBuild(action)) {
                return undefined
            }
            if (isBuildTrack(action) && action.metadata) {
                const { railroadId, pointsGained } = action.metadata
                return {
                    hexId: action.hexId,
                    pointsGained,
                    railroadPoints: this.gameState.points[railroadId]
                }
            }
        }
        return undefined
    })

    // The hexes the map rings now: the build's, or the cities the picked railroad may start in.
    picking: boolean = $derived(this.building || this.starting)
    picks: HexId[] = $derived(this.building ? this.legalHexes : this.startHexes)

    // A ringed hex pressed: a track in a build, or the picked railroad's start in that city.
    async pressPick(hexId: HexId) {
        if (this.building) {
            await this.buildTrack(hexId)
            return
        }
        const city = this.board.cityIn(hexId)
        if (city) {
            await this.startRailroad(city.id)
        }
    }

    async buildTrack(hexId: HexId) {
        if (this.canAct && this.legalHexes.includes(hexId)) {
            await this.applyAction(this.createPlayerAction(BuildTrack, { hexId }))
        }
    }

    async endBuild() {
        if (this.canAct && this.canEndBuild) {
            await this.applyAction(this.createPlayerAction(EndBuild, {}))
        }
    }

    // The colour sold this turn, while its buy waits.
    soldRailroadId: RailroadId | undefined = $derived(
        this.gameState.machineState === MachineState.Buying
            ? this.gameState.trade?.soldRailroadId
            : undefined
    )

    // Every railroad in the buy row; the colour just sold and an empty box cannot be bought.
    buyChoices: BuyChoice[] = $derived.by(() => {
        if (!this.buying || !this.validActionTypes.includes(ActionType.BuyShares)) {
            return []
        }
        return RAILROAD_ORDER.map((railroadId) => ({
            railroadId,
            one: mayBuy(this.gameState, railroadId, 1),
            two: mayBuy(this.gameState, railroadId, 2),
            sold: railroadId === this.soldRailroadId
        }))
    })

    async buyShares(railroadId: RailroadId, count: PurchaseCount) {
        const choice = this.buyChoices.find((candidate) => candidate.railroadId === railroadId)
        const offered = count === 1 ? choice?.one : choice?.two
        if (this.canAct && offered) {
            await this.applyAction(this.createPlayerAction(BuyShares, { railroadId, count }))
        }
    }

    // The Railroads panel: one row a railroad, in railroad order.
    railroadRows: RailroadRow[] = $derived.by(() => {
        const { boxes, points, track } = this.gameState
        const buildable = this.canAct ? this.buildChoices : []
        return RAILROAD_ORDER.map((railroadId) => ({
            railroadId,
            points: points[railroadId],
            box: boxes[railroadId],
            onMap: trackCount(track, railroadId),
            buildable: buildable.includes(railroadId),
            building:
                this.gameState.machineState === MachineState.Building &&
                this.buildingRailroadId === railroadId
        }))
    })

    // The points track: cells from 0 to 30, or to the leading railroad's points past it, each
    // with the railroads on it.
    pointsCells: PointsCell[] = $derived.by(() => {
        const { points } = this.gameState
        const end = Math.max(POINTS_TRACK_END, ...RAILROAD_ORDER.map((id) => points[id]))
        return Array.from({ length: end + 1 }, (_, value) => ({
            value,
            railroadIds: RAILROAD_ORDER.filter((railroadId) => points[railroadId] === value)
        }))
    })

    // The status line: the round and how near the end is, and once the game is over its last
    // round, "final".
    statusLine: string = $derived.by(() => {
        const finalRound = this.actions.findLast(isEndGame)?.metadata?.round
        if (this.gameState.result !== undefined && finalRound !== undefined) {
            return `Round ${finalRound} · final`
        }
        const round = `Round ${roundNumber(this.gameState)}`
        if (this.gameState.mapId === 'map.de') {
            const cities = purpleCities(this.board)
            const filled = cities.filter(
                (city) => railroadsIn(this.gameState.track, city.hexId).length > 0
            )
            return `${round} · Purple cities ${filled.length} of ${cities.length}`
        }
        return `${round} · Empty boxes ${emptyBoxCount(this.gameState)} of ${EMPTY_BOXES_TO_END}`
    })

    // Who the table waits for, for everyone but the player acting.
    waitingFor: string | undefined = $derived.by(() => {
        const playerId = this.actingPlayerId
        return playerId === undefined || this.gameState.result !== undefined
            ? undefined
            : this.getPlayerName(playerId)
    })
}
