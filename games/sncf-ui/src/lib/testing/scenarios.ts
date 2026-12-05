import {
    ActionSource,
    GameEngine,
    PlayerStatus,
    scenarioJson,
    type Game,
    type GameAction,
    type ScenarioData
} from '@tabletop/common'
import {
    ActionType,
    Definition,
    HydratedSncfGameState,
    MachineState,
    SncfRuntime,
    boardMap,
    buildableRailroads,
    buyableRailroads,
    emptyBoxCount,
    mayBuy,
    sellableRailroads,
    stockLimit,
    isBuildTrack,
    isEndGame,
    legalPlacements,
    placementTest,
    railroadsIn,
    roundNumber,
    startCities,
    startableRailroads,
    type CityId,
    type HexId,
    type MapId,
    type RailroadId,
    type SncfGameState
} from '@tabletop/sncf'
import { TestDriver, seededMasterSeed, type DriverHabit } from '@tabletop/sncf/testing'

// The harness's scenarios: positions reached by legal play on the fixture France and Germany. Each
// is a game
// the engine's spec driver (no player of the game) played through the engine from its setup, cut
// at the first position the recipe asks for. scenarios.spec.ts writes the files in src/scenarios by
// file snapshot and fails when one drifts; after a change to the state, an action or a recipe,
// write them again with `pnpm exec vitest run -u src/lib/testing/scenarios.spec.ts`.

export const SCENARIO_SEATS = ['Dana', 'Rhys', 'Ann', 'Tovah'] as const

const FIXED_DATE = new Date('2026-12-01T12:00:00Z')
const engine = new GameEngine(SncfRuntime)

export type Position = { game: Game; state: SncfGameState; actions: GameAction[] }

export type ScenarioRecipe = {
    slug: string
    // The menu's name: the slug with its first letter capitalised.
    name: string
    mapId: MapId
    seed: number
    habit: TableHabit
    // Where the game is cut: the first position, its setup or after a player's action, at which
    // this holds.
    where: (position: Position) => boolean
}

function seatId(name: string): string {
    return name.toLowerCase()
}

function nameOf(slug: string): string {
    const spaced = slug.replaceAll('-', ' ')
    return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

function canonical(state: unknown): SncfGameState {
    if (!SncfRuntime.canonicalStateValidator.Check(state)) {
        throw Error('The host holds the canonical state')
    }
    return state
}

// A started four-seat game on the map for the scenario, its seats Dana to Tovah in turn order, Dana
// holding the Locomotive.
function startPosition(slug: string, mapId: MapId, seed: number): Position {
    const game = SncfRuntime.initializer.initializeGame(
        {
            id: `scenario-${slug}`,
            typeId: Definition.info.id,
            ownerId: 'owner',
            seed,
            config: { map: mapId },
            players: SCENARIO_SEATS.map((name) => ({
                id: seatId(name),
                name,
                isHuman: true,
                status: PlayerStatus.Joined
            }))
        },
        Definition
    )
    const { startedGame, initialState } = engine.startGame(
        { ...game, name: nameOf(slug) },
        {
            masterSeed: seededMasterSeed(seed),
            startingPositions: { playerIds: SCENARIO_SEATS.map(seatId) }
        }
    )
    return { game: startedGame, state: canonical(initialState), actions: [] }
}

const MAX_ACTIONS = 3_000

// The driver's habit for every seat, or 'penalty': a script, not the driver, in which Tovah trades
// every turn, buying two of the leading railroad, while the others build one track a turn into a
// city where they can and otherwise trade one for one, keeping out of Marseille until Tovah holds
// two over the limit, then enter it. Railroads score and one seat ends over the limit.
export type TableHabit = DriverHabit | 'penalty'

type Input = { type: ActionType; playerId: string } & Record<string, unknown>

const TRADER = 'tovah'
const OVER_BY = 2

function scriptedInput(canonicalState: SncfGameState): Input {
    const state = new HydratedSncfGameState(structuredClone(canonicalState))
    const map = board()
    const [playerId] = state.activePlayerIds
    if (playerId === undefined) {
        throw Error(`No seat decides in ${state.machineState}`)
    }
    const byPoints = (a: RailroadId, b: RailroadId) => state.points[b] - state.points[a]
    const marseille = map.cityHexId(MARSEILLE)
    const trader = state.players.find((player) => player.playerId === TRADER)
    const traderDone = (trader?.shareCount ?? 0) >= stockLimit(state.players.length) + OVER_BY
    if (state.machineState === MachineState.Buying) {
        const [railroadId] = buyableRailroads(state).toSorted(byPoints)
        if (railroadId === undefined) {
            throw Error('Nothing to buy')
        }
        const count = playerId === TRADER && mayBuy(state, railroadId, 2) ? 2 : 1
        return { type: ActionType.BuyShares, playerId, railroadId, count }
    }
    if (state.machineState === MachineState.Building) {
        const railroadId = state.building?.railroadId
        if (railroadId === undefined || (state.building?.placed ?? 0) > 0) {
            return { type: ActionType.EndBuild, playerId }
        }
        const legal = legalPlacements(map, state, railroadId)
        const cities = legal.filter(
            (hexId) => map.cityIn(hexId) !== undefined && hexId !== marseille
        )
        const hexId =
            traderDone && legal.includes(marseille)
                ? marseille
                : (cities[0] ?? legal.find((hex) => hex !== marseille))
        if (hexId === undefined) {
            throw Error('No hex to build')
        }
        return { type: ActionType.BuildTrack, playerId, hexId }
    }
    const sellable = sellableRailroads(state, playerId).toSorted(byPoints)
    const buildable = buildableRailroads(map, state)
    const finishing = buildable.find((railroadId) =>
        legalPlacements(map, state, railroadId).includes(marseille)
    )
    const growing = buildable.find((railroadId) =>
        legalPlacements(map, state, railroadId).some(
            (hexId) => hexId !== marseille && map.cityIn(hexId) !== undefined
        )
    )
    const pick = traderDone ? (finishing ?? growing) : growing
    if (playerId !== TRADER && pick !== undefined) {
        return { type: ActionType.ChooseBuild, playerId, railroadId: pick }
    }
    const railroadId = sellable.at(-1)
    if (railroadId === undefined) {
        throw Error(`${playerId} has nothing to do`)
    }
    return { type: ActionType.SellShare, playerId, railroadId }
}

// Every position of the driver's game in order: its setup, then one after each player's action
// and its cascade, to the end.
export function* positionsOf(
    slug: string,
    mapId: MapId,
    seed: number,
    habit: TableHabit
): Generator<Position> {
    let position = startPosition(slug, mapId, seed)
    const driver = habit === 'penalty' ? undefined : new TestDriver(seed, habit)
    yield position
    while (position.state.result === undefined) {
        if (position.actions.length > MAX_ACTIONS) {
            throw Error(`No end within ${MAX_ACTIONS} actions`)
        }
        const input = driver
            ? driver.choose(position.game, position.state).input
            : scriptedInput(position.state)
        const { updatedState, processedActions } = engine.executeCanonicalAction({
            game: position.game,
            state: position.state,
            action: {
                id: `${slug}-${position.state.actionCount}`,
                gameId: position.game.id,
                source: ActionSource.User,
                ...input
            }
        })
        position = {
            game: position.game,
            state: canonical(updatedState),
            actions: [
                ...position.actions,
                ...processedActions.map((action) => ({ ...action, createdAt: FIXED_DATE }))
            ]
        }
        yield position
    }
}

export function scenarioPosition(recipe: ScenarioRecipe): Position {
    for (const position of positionsOf(recipe.slug, recipe.mapId, recipe.seed, recipe.habit)) {
        if (recipe.where(position)) {
            return position
        }
    }
    throw Error(`${recipe.name}: no position in seed ${recipe.seed} meets the recipe`)
}

// The file the harness opens: the game at the position, its state and every action that led there,
// every date fixed so the file is the same each time it is written.
export function scenarioData(recipe: ScenarioRecipe): ScenarioData {
    const { game, state, actions } = scenarioPosition(recipe)
    return {
        game: {
            ...game,
            activePlayerIds: [...state.activePlayerIds],
            createdAt: FIXED_DATE,
            startedAt: FIXED_DATE,
            updatedAt: FIXED_DATE,
            lastActionAt: actions.length > 0 ? FIXED_DATE : undefined,
            lastActionPlayerId: actions.at(-1)?.playerId
        },
        state: { ...state, id: `state-${recipe.slug}` },
        actions
    }
}

export function scenarioFile(recipe: ScenarioRecipe): { fileName: string; contents: string } {
    return { fileName: `${recipe.slug}.json`, contents: scenarioJson(scenarioData(recipe)) }
}

// What the recipes ask of a position.

const board = () => boardMap('map.fr')

function atStep(state: SncfGameState, step: MachineState): boolean {
    return state.machineState === step && state.result === undefined
}

// The hexes the building railroad may enter that already hold another railroad's cube.
export function sharedPicks(state: SncfGameState): HexId[] {
    const railroadId = state.building?.railroadId
    if (railroadId === undefined) {
        return []
    }
    return legalPlacements(board(), state, railroadId).filter(
        (hexId) => railroadsIn(state.track, hexId).length > 0
    )
}

// The hexes only the suburb rule refuses the building railroad.
export function sealingHexes(state: SncfGameState): HexId[] {
    const railroadId = state.building?.railroadId
    if (railroadId === undefined) {
        return []
    }
    return board()
        .hexes.map((hex) => hex.id)
        .filter((hexId) => {
            const verdict = placementTest(board(), state, railroadId, hexId)
            return !verdict.legal && verdict.reason === 'cuts-off-a-railroad'
        })
}

// The rural hexes holding two railroads.
export function sharedRuralHexes(state: SncfGameState): HexId[] {
    return board()
        .hexes.filter((hex) => hex.kind === 'rural')
        .map((hex) => hex.id)
        .filter((hexId) => railroadsIn(state.track, hexId).length >= 2)
}

// What the open build's last track gained, when the last action was a track.
export function lastTrackGain(position: Position): number | undefined {
    const last = position.actions.at(-1)
    return isBuildTrack(last) ? last.metadata?.pointsGained : undefined
}

// How many seats the end scored over the limit, and whether the tie-break chose the winner.
export function endOf(position: Position): { overLimit: number; tied: boolean } | undefined {
    const ended = position.actions.findLast(isEndGame)?.metadata
    if (!ended) {
        return undefined
    }
    const winner = ended.scores.find((score) => score.playerId === ended.winningPlayerIds[0])
    return {
        overLimit: ended.scores.filter((score) => score.overLimit > 0).length,
        tied: ended.scores.filter((score) => score.score === winner?.score).length > 1
    }
}

export const MARSEILLE: CityId = 'city.fr.marseille'

// From a choice of action, the railroads that could enter Marseille with the turn's first track:
// one turn can end the game.
export function marseilleBuilders(state: SncfGameState): RailroadId[] {
    if (!atStep(state, MachineState.ChoosingAction)) {
        return []
    }
    const marseille = board().cityHexId(MARSEILLE)
    return buildableRailroads(board(), state).filter((railroadId) =>
        legalPlacements(board(), state, railroadId).includes(marseille)
    )
}

function recipe(
    slug: string,
    seed: number,
    habit: TableHabit,
    where: (position: Position) => boolean,
    mapId: MapId = 'map.fr'
): ScenarioRecipe {
    return { slug, name: nameOf(slug), mapId, seed, habit, where }
}

const germany = () => boardMap('map.de')

// The colours the seat on the clock may sell now.
export function sellableNow(state: SncfGameState): RailroadId[] {
    const [playerId] = state.activePlayerIds
    if (playerId === undefined) {
        return []
    }
    return sellableRailroads(new HydratedSncfGameState(structuredClone(state)), playerId)
}

// From a choice of action on Germany, the railroads that may start now: none once every railroad
// is on the map or no city lies far enough from every track.
export function germanStarts(state: SncfGameState): RailroadId[] {
    if (
        !atStep(state, MachineState.ChoosingAction) ||
        startCities(germany(), state.track).length === 0
    ) {
        return []
    }
    return startableRailroads(state)
}

// The positions the table must show, named for what they show: seven on France, three on Germany.
export const SCENARIO_RECIPES: readonly ScenarioRecipe[] = [
    // The first turn: Dana chooses between every railroad to build and her colours to sell.
    recipe('opening-turn', 1, 'cities', () => true),
    // A build of two track or more with a ring on a rural hex another railroad holds.
    recipe(
        'shared-hex-build',
        2,
        'cities',
        ({ state }) =>
            atStep(state, MachineState.Building) &&
            (state.building?.placed ?? 0) >= 2 &&
            sharedPicks(state).length > 0
    ),
    // A sale awaiting its buy.
    recipe('sale-and-purchase', 3, 'cities', ({ state }) => atStep(state, MachineState.Buying)),
    // A choice of action with an empty box: some railroads can be built and some cannot.
    recipe(
        'empty-box',
        4,
        'boxes',
        ({ state }) =>
            atStep(state, MachineState.ChoosingAction) &&
            emptyBoxCount(state) >= 1 &&
            buildableRailroads(board(), state).length > 0 &&
            buildableRailroads(board(), state).length < 6
    ),
    // A build whose last track entered a city, beside a hex only the suburb rule refuses.
    recipe(
        'sealed-suburb',
        9,
        'cities',
        (position) =>
            atStep(position.state, MachineState.Building) &&
            (lastTrackGain(position) ?? 0) > 0 &&
            sealingHexes(position.state).length > 0
    ),
    // The game's last turn, in round 4: a railroad can enter Marseille with its first track.
    recipe(
        'last-turn',
        48,
        'cities',
        ({ state }) => roundNumber(state) >= 4 && marseilleBuilders(state).length > 0
    ),
    // The end, a seat over the limit and the winner chosen by the tie-break.
    recipe('end-with-a-penalty', 3, 'penalty', (position) => {
        const ended = endOf(position)
        return ended !== undefined && ended.overLimit > 0 && ended.tied
    }),
    // Germany's first turn: the Locomotive may only start a railroad.
    recipe('germany-opening-turn', 1, 'cities', () => true, 'map.de'),
    // A later choice on Germany: some railroads may start, some may build, and the seat on the
    // clock may sell.
    recipe(
        'germany-start-or-build',
        4,
        'cities',
        ({ state }) => {
            return (
                germanStarts(state).length >= 2 &&
                buildableRailroads(germany(), state).length >= 2 &&
                sellableNow(state).length > 0
            )
        },
        'map.de'
    ),
    // Germany's end: every purple city holds a railroad.
    recipe(
        'germany-end',
        3,
        'cities',
        ({ actions }) =>
            actions.findLast(isEndGame)?.metadata?.triggers.includes('purple-filled') === true,
        'map.de'
    )
]
