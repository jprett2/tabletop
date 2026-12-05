import {
    ActionSource,
    Prng,
    assert,
    assertExists,
    type CanonicalActionTransition,
    type Game,
    type GameAction
} from '@tabletop/common'
import { HydratedChooseAction } from '../actions/chooseAction.js'
import { ActionSpace, isBuildAction, type BuildAction } from '../data/actionSpaces.js'
import { BALKAN_MAP } from '../data/balkanMap.js'
import { BUSINESS_INTERESTS } from '../data/cards.js'
import type { HexKind } from '../data/hexKinds.js'
import { hexCoordinates, type HexId } from '../data/hexes.js'
import { ActionType } from '../definition/actions.js'
import {
    HydratedBalkanRailwaysGameState,
    type BalkanRailwaysGameState,
    type Railway,
    type RailwayRef,
    type TrackCube
} from '../model/gameState.js'
import {
    buildSituation,
    judgeBuild,
    legalNextHexes,
    nextHexRefusal,
    type BuildSituation
} from '../rules/build.js'
import { purchaseRefusal } from '../rules/businessInterests.js'
import { buildIncome, incomeGained } from '../rules/income.js'
import { paymentLoans } from '../rules/money.js'
import { allRailways, railwaysMeet, routeRefusal } from '../rules/orientExpress.js'
import { createGameFor, engine } from './fixtures.js'

// A test-only table that plays whole games by choosing among the legal moves at random from a
// seeded stream. It is never a seat option and never registered with the runtime: specs use it
// to reach the end of a game, and the states on the way, without scripting every move.

type UserInput = { type: ActionType; playerId: string } & Record<string, unknown>

// How a seat leans when it has a choice: how often it builds or buys rather than doing nothing,
// how often it pays off a loan when offered, and the most loans it will hold after a build or a
// purchase. The reckless seat borrows to the ceiling, so some games see a player removed. A seat
// that aims for the Orient Express mostly builds, and builds to close the gap between the
// railways reaching Trieste and those reaching an Approach.
type Temperament = {
    readonly spends: number
    readonly paysOff: number
    readonly loanLimit: number
    readonly aims?: boolean
}

const TEMPERAMENTS: readonly Temperament[] = [
    { spends: 0.95, paysOff: 0.9, loanLimit: 3 },
    { spends: 0.9, paysOff: 0.5, loanLimit: 6 },
    { spends: 1, paysOff: 0.2, loanLimit: 10 },
    { spends: 1, paysOff: 0, loanLimit: 16 }
]

const AIMING: Temperament = { spends: 1, paysOff: 0.5, loanLimit: 8, aims: true }

const BUILD_TRIES = 6
const AIMED_BUILD_TRIES = 30

function reaches(railway: Railway, kind: HexKind): boolean {
    return railway.hexIds.some((hexId) => BALKAN_MAP.kind(hexId) === kind)
}

function hexDistance(a: HexId, b: HexId): number {
    const from = hexCoordinates(a)
    const to = hexCoordinates(b)
    const rows = Math.abs(from.row - to.row)
    return rows + Math.max(0, (Math.abs(from.dcol - to.dcol) - rows) / 2)
}

const TRIESTE = BALKAN_MAP.hexesOfKind('trieste')
const APPROACHES = BALKAN_MAP.hexesOfKind('istanbul-approach')
const nearest = (hexId: HexId, targets: readonly HexId[]) =>
    Math.min(...targets.map((target) => hexDistance(hexId, target)))
const SPAN = Math.min(...TRIESTE.map((hexId) => nearest(hexId, APPROACHES)))

// The hexes within a few steps of a shortest way from Trieste to an Approach.
const CORRIDOR: ReadonlySet<HexId> = new Set(
    BALKAN_MAP.hexes
        .map((hex) => hex.id)
        .filter((hexId) => nearest(hexId, TRIESTE) + nearest(hexId, APPROACHES) <= SPAN + 3)
)

// The hexes of every railway joined, through railways meeting, to one reaching the kind; the
// kind's own hexes if no railway reaches it.
function network(railways: readonly Railway[], kind: HexKind): HexId[] {
    const joined = railways.filter((railway) => reaches(railway, kind))
    for (const railway of joined) {
        joined.push(
            ...railways.filter((other) => !joined.includes(other) && railwaysMeet(railway, other))
        )
    }
    return joined.length > 0
        ? joined.flatMap((railway) => railway.hexIds)
        : BALKAN_MAP.hexesOfKind(kind)
}

// How far the railways from Trieste are from those reaching an Approach: 0 once a route exists.
function routeGap(track: readonly TrackCube[]): number {
    const railways = allRailways(BALKAN_MAP, track)
    const fromTrieste = network(railways, 'trieste')
    const toIstanbul = network(railways, 'istanbul-approach')
    return Math.min(
        ...fromTrieste.map((a) => Math.min(...toIstanbul.map((b) => hexDistance(a, b))))
    )
}

export class RandomTable {
    readonly game: Game
    readonly processed: GameAction[] = []
    readonly transitions: CanonicalActionTransition<BalkanRailwaysGameState>[] = []
    state: BalkanRailwaysGameState
    private readonly prng: Prng
    private readonly temperaments: Record<string, Temperament>

    constructor(playerIds: readonly string[], seed: number, aiming = 0.6) {
        this.game = createGameFor(playerIds)
        this.prng = new Prng({ seed, invocations: 0 })
        this.state = engine.startGame(this.game, {
            masterSeed: seed.toString(16).padStart(32, '0')
        }).initialState
        this.temperaments = Object.fromEntries(
            playerIds.map((playerId) => [
                playerId,
                this.prng.random() < aiming ? AIMING : this.pick(TEMPERAMENTS)
            ])
        )
    }

    get hydrated(): HydratedBalkanRailwaysGameState {
        return new HydratedBalkanRailwaysGameState(structuredClone(this.state))
    }

    // Plays one user action and the system actions it leads to; returns every state on the way.
    playOne(): CanonicalActionTransition<BalkanRailwaysGameState>[] {
        const result = engine.executeCanonicalAction({
            game: this.game,
            state: this.state,
            action: {
                id: `a${this.state.actionCount}`,
                gameId: this.state.gameId,
                source: ActionSource.User,
                ...this.nextInput()
            }
        })
        this.processed.push(...result.processedActions)
        this.transitions.push(...result.actionCascade.transitions)
        this.state = result.updatedState
        return [...result.actionCascade.transitions]
    }

    playToEnd(
        limit: number,
        each?: (transition: CanonicalActionTransition<BalkanRailwaysGameState>) => void
    ) {
        for (let count = 0; this.state.result === undefined; count++) {
            assert(count < limit, `The game did not end within ${limit} user actions`)
            for (const transition of this.playOne()) {
                each?.(transition)
            }
        }
    }

    private nextInput(): UserInput {
        const [playerId] = this.state.activePlayerIds
        assertExists(playerId, `Nobody is active in ${this.state.machineState}`)
        const offered = engine.getValidActionTypesForPlayer(this.game, this.state, playerId)
        assert(
            offered.length > 0,
            `${playerId} is active in ${this.state.machineState} with no move`
        )
        const state = this.hydrated
        const temperament = this.temperaments[playerId]
        const spends = () => this.prng.random() < temperament.spends

        if (offered.includes(ActionType.ChooseAction)) {
            const spaces = HydratedChooseAction.choosableSpaces(state, playerId)
            const builds = spaces.filter(isBuildAction)
            const space =
                temperament.aims && builds.length > 0 && this.prng.random() < 0.85
                    ? this.pick(builds)
                    : this.pick(spaces)
            return { type: ActionType.ChooseAction, playerId, space }
        }
        if (offered.includes(ActionType.ChooseOrientExpressRoute)) {
            return { type: ActionType.ChooseOrientExpressRoute, playerId, route: this.route(state) }
        }
        if (offered.includes(ActionType.BuildTrack)) {
            const { lastAction } = state.getPlayerState(playerId)
            assert(isBuildAction(lastAction), `${playerId} builds after choosing ${lastAction}`)
            const hexes = spends()
                ? this.build(state, playerId, lastAction, temperament)
                : undefined
            return hexes
                ? { type: ActionType.BuildTrack, playerId, hexes }
                : { type: ActionType.BuildNothing, playerId }
        }
        if (offered.includes(ActionType.PurchaseInterest)) {
            const player = state.getPlayerState(playerId)
            const cardIds = BUSINESS_INTERESTS.filter(
                (card) =>
                    purchaseRefusal(BALKAN_MAP, state.track, state.cards, player, card.id) ===
                        undefined &&
                    player.loans + (paymentLoans(player.cash, player.loans, card.value) ?? 0) <=
                        temperament.loanLimit
            ).map((card) => card.id)
            return cardIds.length > 0 && spends()
                ? { type: ActionType.PurchaseInterest, playerId, cardId: this.pick(cardIds) }
                : { type: ActionType.BuyNothing, playerId }
        }
        if (offered.includes(ActionType.PayOffLoan)) {
            return this.prng.random() < temperament.paysOff
                ? { type: ActionType.PayOffLoan, playerId }
                : { type: ActionType.KeepLoans, playerId }
        }
        const [only] = offered
        assert(
            offered.length === 1 &&
                (only === ActionType.BuildNothing || only === ActionType.BuyNothing),
            `No move chosen from ${offered.join(', ')}`
        )
        return { type: only, playerId }
    }

    // Of a few random legal sets within the seat's loan limit, the one raising income most, or
    // for a seat that aims, the one leaving the smallest gap for a route. Undefined if none is
    // found.
    private build(
        state: HydratedBalkanRailwaysGameState,
        playerId: string,
        action: BuildAction,
        { loanLimit, aims }: Temperament
    ): HexId[] | undefined {
        const situation = buildSituation(state, playerId)
        const order = Math.max(0, ...state.track.map((cube) => cube.order))
        let best: { hexes: HexId[]; gap: number; gain: number } | undefined
        for (let attempt = 0; attempt < (aims ? AIMED_BUILD_TRIES : BUILD_TRIES); attempt++) {
            const hexes = this.randomSet(situation, action, aims === true)
            if (!hexes) {
                continue
            }
            const verdict = judgeBuild(situation, action, hexes)
            if (!verdict.legal || situation.loans + verdict.loansNeeded > loanLimit) {
                continue
            }
            const gain = incomeGained(
                buildIncome(BALKAN_MAP, state.track, state.cards, playerId, action, hexes)
            )
            const gap = aims
                ? routeGap([
                      ...state.track,
                      ...hexes.map((hexId, index) => ({
                          hexId,
                          playerId,
                          order: order + 1 + index
                      }))
                  ])
                : 0
            if (!best || gap < best.gap || (gap === best.gap && gain > best.gain)) {
                best = { hexes, gap, gain }
            }
        }
        return best?.hexes
    }

    // A random legal set for the action: hexes added one at a time from those that may join the
    // set, stopping at a random size once the whole set passes the build test. A Start mostly
    // opens in an urban hex, as it needs two; a seat that aims mostly keeps to the corridor
    // between Trieste and Istanbul.
    private randomSet(
        situation: BuildSituation,
        action: BuildAction,
        aims: boolean
    ): HexId[] | undefined {
        const most = Math.min(situation.buildLimit, situation.supply)
        const own = situation.track
            .filter((cube) => cube.playerId === situation.playerId)
            .map((cube) => cube.hexId)
        for (let attempt = 0; attempt < 2; attempt++) {
            const size = 1 + this.prng.randInt(most)
            const staged: HexId[] = []
            let legal: HexId[] | undefined
            while (staged.length < most) {
                let candidates = this.nextHexes(situation, action, staged, own)
                const narrowed = candidates.filter(
                    (hexId) =>
                        (!aims || CORRIDOR.has(hexId)) &&
                        (staged.length > 0 ||
                            action !== ActionSpace.Start ||
                            BALKAN_MAP.isUrban(hexId))
                )
                if (narrowed.length > 0 && this.prng.random() < 0.9) {
                    candidates = narrowed
                }
                if (candidates.length === 0) {
                    break
                }
                staged.push(this.pick(candidates))
                if (judgeBuild(situation, action, staged).legal) {
                    legal = [...staged]
                    if (staged.length >= size) {
                        break
                    }
                }
            }
            if (legal) {
                return legal
            }
        }
        return undefined
    }

    // The hexes that may join the staged set: legalNextHexes, asking only the hexes beside the
    // staged cubes (and, but for a Start, the player's own), or any hex for a Start's first cube.
    private nextHexes(
        situation: BuildSituation,
        action: BuildAction,
        staged: readonly HexId[],
        own: readonly HexId[]
    ): HexId[] {
        if (staged.length === 0 && action === ActionSpace.Start) {
            return legalNextHexes(situation, action, staged)
        }
        const besides = action === ActionSpace.Start ? staged : [...staged, ...own]
        const nearby = new Set(besides.flatMap((hexId) => BALKAN_MAP.adjacentHexIds(hexId)))
        return [...nearby].filter(
            (hexId) => nextHexRefusal(situation, action, staged, hexId) === undefined
        )
    }

    // A route from Trieste to an Approach found by a search over the railways in a random order:
    // each railway in the chain meets the next.
    private route(state: HydratedBalkanRailwaysGameState): RailwayRef[] {
        const railways = this.shuffled(allRailways(BALKAN_MAP, state.track))
        const previous = new Map<Railway, Railway | undefined>()
        const queue = railways.filter((railway) => reaches(railway, 'trieste'))
        for (const railway of queue) {
            previous.set(railway, undefined)
        }
        for (const railway of queue) {
            if (reaches(railway, 'istanbul-approach')) {
                const chain: Railway[] = []
                for (let link: Railway | undefined = railway; link; link = previous.get(link)) {
                    chain.unshift(link)
                }
                assert(routeRefusal(BALKAN_MAP, chain) === undefined, 'The search finds a route')
                return chain.map((link) => ({ playerId: link.playerId, hexId: link.hexIds[0] }))
            }
            for (const other of railways) {
                if (!previous.has(other) && railwaysMeet(railway, other)) {
                    previous.set(other, railway)
                    queue.push(other)
                }
            }
        }
        throw new Error('No route joins Trieste to an Approach')
    }

    private pick<T>(items: readonly T[]): T {
        assert(items.length > 0, 'A pick needs a choice')
        return items[this.prng.randInt(items.length)]
    }

    private shuffled<T>(items: readonly T[]): T[] {
        const copy = [...items]
        for (let index = copy.length - 1; index > 0; index--) {
            const other = this.prng.randInt(index + 1)
            ;[copy[index], copy[other]] = [copy[other], copy[index]]
        }
        return copy
    }
}
