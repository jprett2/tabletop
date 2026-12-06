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
import { IBERIAN_MAP } from '../data/iberianMap.js'
import { BUSINESS_INTERESTS } from '../data/cards.js'
import type { HexId } from '../data/hexes.js'
import { ActionType } from '../definition/actions.js'
import {
    HydratedIberianRailwaysGameState,
    type IberianRailwaysGameState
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
import { createGameFor, engine } from './fixtures.js'

// A test-only table that plays whole games by choosing among the legal moves at random from a
// seeded stream. It is never a seat option and never registered with the runtime: specs use it
// to reach the end of a game, and the states on the way, without scripting every move.

type UserInput = { type: ActionType; playerId: string } & Record<string, unknown>

// How a seat leans when it has a choice: how often it builds or buys rather than doing nothing,
// how often it pays off a loan when offered, and the most loans it will hold after a build or a
// purchase. The reckless seat borrows to the ceiling, so some games see a player removed.
type Temperament = {
    readonly spends: number
    readonly paysOff: number
    readonly loanLimit: number
}

const TEMPERAMENTS: readonly Temperament[] = [
    { spends: 0.95, paysOff: 0.9, loanLimit: 3 },
    { spends: 0.9, paysOff: 0.5, loanLimit: 6 },
    { spends: 1, paysOff: 0.2, loanLimit: 10 },
    { spends: 1, paysOff: 0, loanLimit: 16 }
]

const BUILD_TRIES = 6

export class RandomTable {
    readonly game: Game
    readonly processed: GameAction[] = []
    readonly transitions: CanonicalActionTransition<IberianRailwaysGameState>[] = []
    state: IberianRailwaysGameState
    private readonly prng: Prng
    private readonly temperaments: Record<string, Temperament>

    constructor(playerIds: readonly string[], seed: number) {
        this.game = createGameFor(playerIds)
        this.prng = new Prng({ seed, invocations: 0 })
        this.state = engine.startGame(this.game, {
            masterSeed: seed.toString(16).padStart(32, '0')
        }).initialState
        this.temperaments = Object.fromEntries(
            playerIds.map((playerId) => [playerId, this.pick(TEMPERAMENTS)])
        )
    }

    get hydrated(): HydratedIberianRailwaysGameState {
        return new HydratedIberianRailwaysGameState(structuredClone(this.state))
    }

    // Plays one user action and the system actions it leads to; returns every state on the way.
    playOne(): CanonicalActionTransition<IberianRailwaysGameState>[] {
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
        each?: (transition: CanonicalActionTransition<IberianRailwaysGameState>) => void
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
            const space = this.pick(HydratedChooseAction.choosableSpaces(state, playerId))
            return { type: ActionType.ChooseAction, playerId, space }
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
                    purchaseRefusal(state.cards, player, card.id) === undefined &&
                    player.loans + (paymentLoans(player.cash, player.loans, card.value) ?? 0) <=
                        temperament.loanLimit
            ).map((card) => card.id)
            return cardIds.length > 0 && spends()
                ? { type: ActionType.PurchaseInterest, playerId, cardId: this.pick(cardIds) }
                : { type: ActionType.BuyNothing, playerId }
        }
        // An insolvent seat always pays off when it can: otherwise one whose income pays its
        // interest would sit out every turn and the game could never end.
        if (offered.includes(ActionType.PayOffLoan)) {
            return state.getPlayerState(playerId).isInsolvent ||
                this.prng.random() < temperament.paysOff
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

    // Of a few random legal sets within the seat's loan limit, the one raising income most.
    // Undefined if none is found.
    private build(
        state: HydratedIberianRailwaysGameState,
        playerId: string,
        action: BuildAction,
        { loanLimit }: Temperament
    ): HexId[] | undefined {
        const situation = buildSituation(state, playerId)
        let best: { hexes: HexId[]; gain: number } | undefined
        for (let attempt = 0; attempt < BUILD_TRIES; attempt++) {
            const hexes = this.randomSet(situation, action)
            if (!hexes) {
                continue
            }
            const verdict = judgeBuild(situation, action, hexes)
            if (!verdict.legal || situation.loans + verdict.loansNeeded > loanLimit) {
                continue
            }
            const gain = incomeGained(
                buildIncome(IBERIAN_MAP, state.track, state.cards, playerId, action, hexes)
            )
            if (!best || gain > best.gain) {
                best = { hexes, gain }
            }
        }
        return best?.hexes
    }

    // A random legal set for the action: hexes added one at a time from those that may join the
    // set, stopping at a random size once the whole set passes the build test. A Start mostly
    // opens in an urban hex, as it needs two.
    private randomSet(situation: BuildSituation, action: BuildAction): HexId[] | undefined {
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
                        staged.length > 0 ||
                        action !== ActionSpace.Start ||
                        IBERIAN_MAP.isUrban(hexId)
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
        const nearby = new Set(besides.flatMap((hexId) => IBERIAN_MAP.adjacentHexIds(hexId)))
        return [...nearby].filter(
            (hexId) => nextHexRefusal(situation, action, staged, hexId) === undefined
        )
    }

    private pick<T>(items: readonly T[]): T {
        assert(items.length > 0, 'A pick needs a choice')
        return items[this.prng.randInt(items.length)]
    }
}
