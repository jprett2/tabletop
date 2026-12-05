import { GameEngine, assert, assertExists, getPrng, type RandomFunction } from '@tabletop/common'
import {
    ActionType,
    ColoradoMidlandRuntime,
    DISTRICT_IDS,
    citiesWithRoom,
    coloradoBoard,
    districtsHeld,
    districtsReached,
    legalPlacements,
    unusedColourGroups,
    type HexId,
    type HydratedColoradoMidlandGameState,
    type LegalPlacement
} from '@tabletop/colorado-midland'
import {
    act,
    hydrated,
    onTheClock,
    startTable,
    type ActionFields,
    type PlayedTable
} from './sessionHarness.js'

// For specs and the harness's scenarios only: scripted seats that pick among the moves the engine
// offers, from a seeded stream, so a stream plays the same game each time. They are no player:
// never registered, offered as a seat or exported from the package, and no better than chance.

// How often a turn shuts a mine down or starts a railroad when it may, rather than building; how
// often a cube goes to any legal hex rather than one of the cheapest; how often a takeover is
// declined; and which hexes the seats prefer, among those the step allows.
export type Policy = {
    shutDown: number
    start: number
    anyPlacement: number
    decline: number
    prefer?: (
        placements: LegalPlacement[],
        state: HydratedColoradoMidlandGameState
    ) => LegalPlacement[]
}

export const PLAIN: Policy = { shutDown: 0.15, start: 0.2, anyPlacement: 0.1, decline: 0.25 }

const board = coloradoBoard()

// How many steps each hex lies from the nearest of the hexes given, over the board's sides.
function stepsFrom(targets: readonly HexId[]): Map<HexId, number> {
    const steps = new Map<HexId, number>(targets.map((hexId) => [hexId, 0]))
    let frontier = [...targets]
    while (frontier.length > 0) {
        const next: HexId[] = []
        for (const hexId of frontier) {
            const step = (steps.get(hexId) ?? 0) + 1
            for (const neighbour of board.adjacentHexIds(hexId)) {
                if (!steps.has(neighbour)) {
                    steps.set(neighbour, step)
                    next.push(neighbour)
                }
            }
        }
        frontier = next
    }
    return steps
}

// The placements nearest a district no railroad has reached yet, or failing that any district:
// seats that head for the mines, so games score and reach every district.
export function towardDistricts(
    placements: LegalPlacement[],
    state: HydratedColoradoMidlandGameState
): LegalPlacement[] {
    const reached = districtsReached(board, state.track)
    const open = DISTRICT_IDS.filter((districtId) => !reached.includes(districtId))
    const steps = stepsFrom(
        (open.length > 0 ? open : DISTRICT_IDS).map((id) => board.districtHexId(id))
    )
    const away = (placement: LegalPlacement) => steps.get(placement.hexId) ?? Infinity
    const nearest = Math.min(...placements.map(away))
    return placements.filter((placement) => away(placement) === nearest)
}

export const TOWARD_DISTRICTS: Policy = {
    shutDown: 0.05,
    start: 0.5,
    anyPlacement: 0,
    decline: 0,
    prefer: towardDistricts
}
const engine = new GameEngine(ColoradoMidlandRuntime)
const STEP_LIMIT = 3_000

function pick<T>(options: readonly T[], random: RandomFunction): T {
    const option = options[Math.floor(random() * options.length)]
    assertExists(option, 'The scripted seat has nothing to choose from')
    return option
}

function placement(
    state: HydratedColoradoMidlandGameState,
    policy: Policy,
    random: RandomFunction
): LegalPlacement {
    const pointsLeft = state.building?.pointsLeft
    assertExists(pointsLeft, 'No Build is open')
    const placements = legalPlacements(board, state, pointsLeft)
    const preferred = policy.prefer?.(placements, state) ?? []
    const from = preferred.length > 0 ? preferred : placements
    if (random() < policy.anyPlacement) {
        return pick(from, random)
    }
    const cheapest = Math.min(...from.map((candidate) => candidate.cost))
    return pick(
        from.filter((candidate) => candidate.cost === cheapest),
        random
    )
}

// The move of the player on the clock, drawn from the stream by the policy.
export function scriptedMove(
    table: PlayedTable,
    policy: Policy,
    random: RandomFunction
): ActionFields {
    const playerId = onTheClock(table)
    const offered = engine.getValidActionTypesForPlayer(table.game, table.state, playerId)
    assert(offered.length > 0, `${playerId} is offered nothing in ${table.state.machineState}`)
    const state = hydrated(table)
    if (offered.includes(ActionType.ChooseFirstRailroad)) {
        return {
            type: ActionType.ChooseFirstRailroad,
            railroadId: pick(unusedColourGroups(state.railroads), random)
        }
    }
    if (offered.includes(ActionType.PlaceClaim)) {
        return {
            type: ActionType.PlaceClaim,
            districtId: pick(districtsHeld(state.getPlayerState(playerId).holdings), random)
        }
    }
    if (offered.includes(ActionType.TakeOverGroup)) {
        if (random() < policy.decline) {
            return { type: ActionType.DeclineTakeover }
        }
        return {
            type: ActionType.TakeOverGroup,
            groupId: pick(unusedColourGroups(state.railroads), random)
        }
    }
    if (offered.includes(ActionType.FinishBuild)) {
        return { type: ActionType.FinishBuild }
    }
    if (offered.includes(ActionType.BuildTrack)) {
        const { railroadId, hexId } = placement(state, policy, random)
        return { type: ActionType.BuildTrack, railroadId, hexId }
    }
    if (offered.includes(ActionType.StartRailroad) && random() < policy.start) {
        return {
            type: ActionType.StartRailroad,
            groupId: pick(unusedColourGroups(state.railroads), random),
            cityId: pick(citiesWithRoom(board, state.track), random)
        }
    }
    if (offered.includes(ActionType.ShutDownMine) && random() < policy.shutDown) {
        const ownMines = state.mineTrack.flatMap((mine) =>
            mine?.playerId === playerId ? [mine.mineId] : []
        )
        const held = districtsHeld(state.getPlayerState(playerId).holdings)
        return {
            type: ActionType.ShutDownMine,
            mineId: pick(ownMines, random),
            ...(held.length === 0 ? {} : { replacementDistrictId: pick(held, random) })
        }
    }
    assert(offered.includes(ActionType.Build), `Nothing to choose from: ${offered.join()}`)
    return { type: ActionType.Build }
}

// Plays a game of scripted seats from the stream until it ends or `stop` holds.
export function playScripted(
    table: PlayedTable,
    stream: number,
    policy: Policy = PLAIN,
    stop: (table: PlayedTable) => boolean = () => false
): PlayedTable {
    const random = getPrng(stream)
    let played = table
    for (let step = 0; step < STEP_LIMIT; step++) {
        if (played.state.result !== undefined || stop(played)) {
            return played
        }
        played = act(played, scriptedMove(played, policy, random))
    }
    throw Error('The scripted game did not finish')
}

// The first position, in scripted games of `count` seats from each stream in turn, where `holds`
// is true; every move is played through the engine.
export function tableWhere(
    holds: (table: PlayedTable) => boolean,
    policy: Policy = PLAIN,
    count = 4,
    streams = 40
): PlayedTable {
    for (let stream = 1; stream <= streams; stream++) {
        const table = playScripted(startTable(count), stream, policy, holds)
        if (holds(table)) {
            return table
        }
    }
    throw Error('No scripted game reached the position')
}
