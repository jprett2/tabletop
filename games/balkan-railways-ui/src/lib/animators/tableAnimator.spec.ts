import { afterEach, describe, expect, it, vi } from 'vitest'
import { AnimationContext, type GameStateChangeListener } from '@tabletop/frontend-components'
import {
    ActionSpace,
    ActionType,
    BUSINESS_INTERESTS,
    MachineState,
    routeContinuations,
    BALKAN_MAP,
    type Railway
} from '@tabletop/balkan-railways'
import { BOARD_HEIGHT, BOARD_WIDTH } from '$lib/utils/boardGeometry.js'
import { PANEL } from '$lib/utils/marginPanel.js'
import {
    HEX,
    act,
    edited,
    hydrated,
    pathBetween,
    pathToNearestCity,
    seatId,
    startTable,
    withTrack,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import { stepOf, type TransitionStep } from '$lib/testing/transitionSteps.js'
import {
    BOARD_KEY,
    LIMIT_KEY,
    TableMotion,
    cardKey,
    cubeKey,
    incomeKey,
    loansKey,
    locomotiveKey,
    playerKey,
    routeLightKey,
    type Box,
    type MotionTarget,
    type State
} from './motion.svelte.js'
import {
    CARD,
    COUNT,
    DROP,
    FLIGHT,
    LIMIT,
    LOCOMOTIVE,
    QUICK,
    ROUTE,
    tableAnimator
} from './tableAnimator.js'

const dana = seatId('Dana')

/** An element of the table: its box on screen and the inline style the animators write. */
class FakeElement implements MotionTarget {
    readonly props = new Map<string, string>()
    readonly style = {
        getPropertyValue: (property: string) => this.props.get(property) ?? '',
        setProperty: (property: string, value: string) => {
            this.props.set(property, value)
        },
        removeProperty: (property: string) => {
            const value = this.props.get(property) ?? ''
            this.props.delete(property)
            return value
        }
    }

    constructor(public rect: Box = { left: 0, top: 0, width: 20, height: 20 }) {}

    getBoundingClientRect(): Box {
        return this.rect
    }
}

type Drawn = { motion: TableMotion; elements: Map<string, FakeElement> }

/**
 * The table drawn for a step: the layer, the map at one pixel a map unit, each seat's card with
 * its income and loans, its locomotive, the build limit marker, the cards, every cube of either
 * state, and the route's lights and flyers the step may draw.
 */
function drawn(step: Pick<TransitionStep, 'from' | 'to'>, live: () => number = () => 0): Drawn {
    const motion = new TableMotion(live)
    const elements = new Map<string, FakeElement>()
    const put = (key: string, rect?: Box) => {
        if (elements.has(key)) return
        const element = new FakeElement(rect)
        elements.set(key, element)
        motion.register(key, element)
    }
    motion.setLayer(new FakeElement({ left: 0, top: 0, width: 4000, height: 4000 }))
    put(BOARD_KEY, { left: 0, top: 0, width: BOARD_WIDTH, height: BOARD_HEIGHT })
    put(LIMIT_KEY)
    step.from.players.forEach((player, index) => {
        const top = 100 + index * 80
        put(playerKey(player.playerId), { left: 3000, top, width: 300, height: 70 })
        put(incomeKey(player.playerId), { left: 3010, top: top + 30, width: 60, height: 16 })
        put(loansKey(player.playerId), { left: 3080, top: top + 30, width: 80, height: 16 })
        put(locomotiveKey(player.playerId))
    })
    for (const card of BUSINESS_INTERESTS) put(cardKey(card.id))
    for (const state of [step.from, step.to]) {
        for (const cube of state.track) put(cubeKey(cube.hexId, cube.playerId))
    }
    step.to.orientExpress?.route.forEach((_, index) => {
        put(routeLightKey(index))
        put(`gain:${index}`)
    })
    return { motion, elements }
}

function get(table: Drawn, key: string): FakeElement {
    const element = table.elements.get(key)
    if (!element) throw Error(`Nothing drawn for ${key}`)
    return element
}

const opened: AnimationContext[] = []

afterEach(() => {
    for (const animationContext of opened.splice(0)) {
        animationContext.actionTimeline.kill()
        animationContext.finalTimeline.kill()
    }
    vi.restoreAllMocks()
})

type Kind = 'own-action' | 'other-action' | 'undo' | 'history'

async function play(
    listener: GameStateChangeListener<State>,
    {
        from,
        to,
        action
    }: Pick<TransitionStep, 'from' | 'to'> & { action?: TransitionStep['action'] },
    kind: Kind = action ? 'other-action' : 'undo'
): Promise<AnimationContext> {
    const animationContext = new AnimationContext()
    animationContext.actionTimeline.pause()
    opened.push(animationContext)
    await listener({ kind, from, to, action, animationContext })
    return animationContext
}

function at(animationContext: AnimationContext, time: number) {
    animationContext.actionTimeline.seek(time, false)
}

function playThrough(animationContext: AnimationContext) {
    animationContext.actionTimeline.progress(1)
}

function reduceMotion() {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
        matches: true,
        media: '(prefers-reduced-motion: reduce)',
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false
    })
}

function translate(element: FakeElement): { x: number; y: number } {
    const match = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(
        element.props.get('transform') ?? ''
    )
    return match ? { x: Number(match[1]), y: Number(match[2]) } : { x: NaN, y: NaN }
}

function kept(table: PlayedTable): PlayedTable {
    return table.state.machineState === MachineState.PayingOff
        ? act(table, { type: ActionType.KeepLoans })
        : table
}

// Dana chooses Start and builds in Trieste and Ljubljana: two cubes, two loans, income $5.
function firstTurn() {
    const opening = startTable()
    const building = act(opening, { type: ActionType.ChooseAction, space: ActionSpace.Start })
    const built = kept(
        act(building, { type: ActionType.BuildTrack, hexes: [HEX.trieste, HEX.ljubljana] })
    )
    return {
        choose: stepOf(opening, building, ActionType.ChooseAction),
        build: stepOf(building, built, ActionType.BuildTrack),
        endTurn: stepOf(building, built, ActionType.EndTurn)
    }
}

// Dana's Expand first joins Trieste to an Approach; she picks the Orient Express route.
function routeStep(): TransitionStep {
    const rhysRailway = pathToNearestCity(HEX.approach)
    const city = rhysRailway[rhysRailway.length - 1]
    let table = edited(
        withTrack(startTable(5), {
            [seatId('Rhys')]: rhysRailway,
            [dana]: pathBetween(HEX.trieste, city).slice(0, -1)
        }),
        (state) => {
            state.getPlayerState(dana).lastAction = ActionSpace.Start
        }
    )
    table = act(table, { type: ActionType.ChooseAction, space: ActionSpace.Expand })
    table = act(table, { type: ActionType.BuildTrack, hexes: [city] })
    const picked: Railway[] = []
    for (;;) {
        const [next] = routeContinuations(BALKAN_MAP, table.state.track, picked)
        if (!next) break
        picked.push(next)
    }
    const route = picked.map((railway) => ({
        playerId: railway.playerId,
        hexId: railway.hexIds[0]
    }))
    return stepOf(
        table,
        act(table, { type: ActionType.ChooseOrientExpressRoute, route }),
        ActionType.ChooseOrientExpressRoute
    )
}

describe('the table animator: cubes', () => {
    it('drops each built cube into its hex in the order placed: drawn ahead of the state, from above and unseen', async () => {
        const { build } = firstTurn()
        const table = drawn(build)
        const animationContext = await play(tableAnimator(table.motion), build)
        // The map draws the step's track at once, so the new cubes mount before they move.
        expect(table.motion.track(build.from.track)).toEqual(build.to.track)
        const first = get(table, cubeKey(HEX.trieste, dana))
        const second = get(table, cubeKey(HEX.ljubljana, dana))
        expect(translate(first).y).toBe(-DROP.height)
        expect(second.props.get('opacity')).toBe('0')
        at(animationContext, DROP.fall)
        expect(translate(first).y).toBe(0)
        expect(Number(second.props.get('opacity'))).toBeLessThan(1)
        playThrough(animationContext)
        expect(translate(second).y).toBe(0)
        expect(second.props.get('opacity')).toBe('1')
        table.motion.settle()
        expect(first.props.size).toBe(0)
        expect(table.motion.track(build.from.track)).toEqual(build.from.track)
    })

    it('pops a cube in within 200 ms without an action, and takes one away at once on an Undo', async () => {
        const { build } = firstTurn()
        const table = drawn(build)
        const listener = tableAnimator(table.motion)
        const forward = await play(listener, { from: build.from, to: build.to })
        expect(forward.actionTimeline.duration()).toBeLessThanOrEqual(0.2)
        expect(QUICK.pop).toBeLessThanOrEqual(0.2)
        expect(get(table, cubeKey(HEX.trieste, dana)).props.get('transform')).toBe('scale(0)')
        table.motion.settle()
        const back = await play(listener, { from: build.to, to: build.from })
        expect(back.actionTimeline.duration()).toBe(0)
        expect(table.motion.track(build.to.track)).toEqual(build.from.track)
    })
})

describe('the table animator: the margin panel', () => {
    it('slides the chooser’s locomotive to its new box, and the locomotives left behind close up', async () => {
        const { choose } = firstTurn()
        const table = drawn(choose)
        const animationContext = await play(tableAnimator(table.motion), choose)
        expect(animationContext.actionTimeline.duration()).toBeCloseTo(LOCOMOTIVE.slide)
        const locomotive = get(table, locomotiveKey(dana))
        expect(translate(locomotive)).toEqual({ x: 0, y: 0 })
        playThrough(animationContext)
        expect(translate(locomotive).x).toBeLessThan(0)
        expect(translate(get(table, locomotiveKey(seatId('Rhys'))))).toEqual({
            x: -(PANEL.locomotive.width + PANEL.locomotive.gap),
            y: 0
        })
        table.motion.settle()
        expect(locomotive.props.size).toBe(0)
    })

    it('a later step of the same change slides a locomotive on from where the earlier one left it', async () => {
        const { choose } = firstTurn()
        const table = drawn(choose)
        const listener = tableAnimator(table.motion)
        const first = await play(listener, choose)
        playThrough(first)
        const once = translate(get(table, locomotiveKey(dana)))
        // The same move again, as the next step of one replay: it starts where the first ended.
        const second = await play(listener, choose)
        expect(translate(get(table, locomotiveKey(dana)))).toEqual(once)
        playThrough(second)
        expect(translate(get(table, locomotiveKey(dana)))).toEqual({ x: 2 * once.x, y: 2 * once.y })
    })

    it('steps the build limit marker one box up at the end of a turn that built', async () => {
        const { endTurn } = firstTurn()
        const table = drawn(endTurn)
        const animationContext = await play(tableAnimator(table.motion), endTurn)
        expect(animationContext.actionTimeline.duration()).toBeCloseTo(LIMIT.step)
        playThrough(animationContext)
        expect(translate(get(table, LIMIT_KEY))).toEqual({
            x: PANEL.limitBox + PANEL.limitGap,
            y: 0
        })
    })
})

describe('the table animator: figures and cards', () => {
    it('counts the income up and ticks the loans up on the player card once the cubes have landed', async () => {
        const { build } = firstTurn()
        const table = drawn(build)
        const animationContext = await play(tableAnimator(table.motion), build)
        const landed = DROP.stagger + DROP.fall
        expect(animationContext.actionTimeline.duration()).toBeCloseTo(landed + COUNT.time)
        at(animationContext, landed - 0.01)
        expect(table.motion.shown(incomeKey(dana), 0)).toBe(0)
        at(animationContext, landed + COUNT.time / 2)
        expect(table.motion.shown(loansKey(dana), 0)).toBe(1)
        playThrough(animationContext)
        expect(table.motion.shown(incomeKey(dana), 0)).toBe(5)
        expect(table.motion.shown(loansKey(dana), 0)).toBe(2)
        table.motion.settle()
        expect(table.motion.shown(incomeKey(dana), 0)).toBe(0)
    })

    it('flips a bought card edge-on and back, showing its owner from the turn', async () => {
        const buying = act(startTable(), {
            type: ActionType.ChooseAction,
            space: ActionSpace.Purchase
        })
        const step = stepOf(
            buying,
            act(buying, { type: ActionType.PurchaseInterest, cardId: 'card.ljubljana' }),
            ActionType.PurchaseInterest
        )
        const table = drawn(step)
        const animationContext = await play(tableAnimator(table.motion), step)
        const card = get(table, cardKey('card.ljubljana'))
        at(animationContext, CARD.half - 0.001)
        expect(table.motion.cards(step.from.cards)).toEqual(step.from.cards)
        at(animationContext, CARD.half + 0.001)
        expect(card.props.get('transform')).toMatch(/^scaleX\(0\.0/)
        expect(table.motion.cards(step.from.cards)).toEqual(step.to.cards)
        playThrough(animationContext)
        expect(card.props.get('transform')).toBe('scaleX(1)')
    })

    it('greys a card turned face down, from the panel’s colours to the paid card’s', async () => {
        const buying = act(startTable(), {
            type: ActionType.ChooseAction,
            space: ActionSpace.Purchase
        })
        const bought = act(buying, { type: ActionType.PurchaseInterest, cardId: 'card.ljubljana' })
        const turned = edited(bought, (state) => {
            state.turnCardsFaceDown(['card.ljubljana'])
        })
        const action = bought.actions.at(-1)
        const step = { from: hydrated(bought), to: hydrated(turned), action }
        const table = drawn(step)
        const animationContext = await play(tableAnimator(table.motion), step)
        const card = get(table, cardKey('card.ljubljana'))
        playThrough(animationContext)
        expect(card.props.get('background-color')).toBe(
            'color-mix(in srgb, var(--br-disabled-fill) 100.0%, var(--br-panel))'
        )
        expect(card.props.get('color')).toBe(
            'color-mix(in srgb, var(--br-muted) 100.0%, var(--br-ink))'
        )
    })
})

describe('the table animator: the Orient Express and a player out', () => {
    it('lights the route’s railways in order, then each gain rises and flies to its owner’s income, which counts up as it lands', async () => {
        const step = routeStep()
        const route = step.to.orientExpress?.route ?? []
        expect(route.length).toBeGreaterThan(1)
        const table = drawn(step)
        const animationContext = await play(tableAnimator(table.motion), step)
        expect(table.motion.routeLight).toEqual(route)
        expect(get(table, routeLightKey(0)).props.get('opacity')).toBe('0')
        at(animationContext, ROUTE.light)
        expect(get(table, routeLightKey(0)).props.get('opacity')).toBe('1')
        expect(Number(get(table, routeLightKey(1)).props.get('opacity'))).toBeLessThan(1)
        expect(table.motion.flyers.map((flyer) => flyer.text)).toContain('+$5')
        const lit = (route.length - 1) * ROUTE.gap + ROUTE.light
        const lands = lit + FLIGHT.rise + FLIGHT.fly
        const owner = route[0]?.playerId ?? ''
        const income = step.from.getPlayerState(owner).income
        at(animationContext, lands - 0.01)
        expect(table.motion.shown(incomeKey(owner), income)).toBe(income)
        playThrough(animationContext)
        expect(table.motion.shown(incomeKey(owner), income)).toBe(
            step.to.getPlayerState(owner).income
        )
        table.motion.settle()
        expect(table.motion.routeLight).toBeUndefined()
        expect(table.motion.flyers).toEqual([])
    })

    it('greys a player who goes out and lifts their locomotive off the track', async () => {
        const insolvent = edited(
            act(startTable(), { type: ActionType.ChooseAction, space: ActionSpace.Purchase }),
            (state) => {
                const player = state.getPlayerState(dana)
                player.loans = 16
                player.income = 0
            }
        )
        const step = stepOf(
            insolvent,
            kept(act(insolvent, { type: ActionType.BuyNothing })),
            ActionType.EndTurn
        )
        const table = drawn(step)
        const animationContext = await play(tableAnimator(table.motion), step)
        playThrough(animationContext)
        const card = get(table, playerKey(dana))
        expect(card.props.get('background-color')).toBe(
            'color-mix(in srgb, var(--br-disabled-fill) 100.0%, var(--br-panel))'
        )
        const locomotive = get(table, locomotiveKey(dana))
        expect(locomotive.props.get('opacity')).toBe('0')
        expect(translate(locomotive).y).toBe(-LOCOMOTIVE.lift)
    })
})

describe('the table animator: reduced motion, interruption and replay', () => {
    it('makes every change at once with reduced motion, even with an action', async () => {
        reduceMotion()
        const { build } = firstTurn()
        const table = drawn(build)
        const animationContext = await play(tableAnimator(table.motion), build)
        expect(animationContext.actionTimeline.duration()).toBe(0)
        expect(table.motion.track(build.from.track)).toEqual(build.from.track)
        expect([...table.elements.values()].every((element) => element.props.size === 0)).toBe(true)
    })

    it('moves nothing while no table is drawn', async () => {
        const { build } = firstTurn()
        const table = drawn(build)
        table.motion.setLayer(undefined)
        const animationContext = await play(tableAnimator(table.motion), build)
        expect(animationContext.actionTimeline.duration()).toBe(0)
        expect(table.motion.track(build.from.track)).toEqual(build.from.track)
    })

    it('ends a playing step at once when a newer state of the live game arrives, and moves nothing more until it is shown', async () => {
        const { build, endTurn } = firstTurn()
        let live = 10
        const table = drawn(build, () => live)
        const listener = tableAnimator(table.motion)
        const animationContext = await play(listener, build, 'other-action')
        animationContext.actionTimeline.paused(false)
        const started = performance.now()
        const playing = animationContext.play()
        await new Promise((resolve) => setTimeout(resolve, 30))
        live = 11
        await playing
        expect(performance.now() - started).toBeLessThan(500)
        expect(table.motion.interrupted).toBe(true)
        expect([...get(table, cubeKey(HEX.trieste, dana)).props.keys()]).toEqual([])
        // The cubes stay shown ahead, as the state about to be shown draws them.
        expect(table.motion.track(build.from.track)).toEqual(build.to.track)

        // The rest of the change moves nothing; the next state shown moves again.
        const rest = await play(listener, endTurn, 'other-action')
        expect(rest.actionTimeline.duration()).toBe(0)
        table.motion.settle()
        const next = await play(listener, endTurn, 'other-action')
        expect(next.actionTimeline.duration()).toBeGreaterThan(0)
    })

    it('history replay is not ended by the live game moving on', async () => {
        const { build, endTurn } = firstTurn()
        let live = 10
        const table = drawn(build, () => live)
        const listener = tableAnimator(table.motion)
        await play(listener, build, 'history')
        live = 11
        const later = await play(listener, endTurn, 'history')
        expect(later.actionTimeline.duration()).toBeGreaterThan(0)
        expect(table.motion.interrupted).toBe(false)
    })

    it('replays per action: the cubes of one step still drop when a later step of the same replay moves the build limit', async () => {
        const { build, endTurn } = firstTurn()
        const table = drawn(build)
        const listener = tableAnimator(table.motion)
        const first = await play(listener, build, 'history')
        expect(translate(get(table, cubeKey(HEX.trieste, dana))).y).toBe(-DROP.height)
        playThrough(first)
        const second = await play(listener, endTurn, 'history')
        // The cubes stay where they landed, shown ahead, while the next step plays its own motion.
        expect(translate(get(table, cubeKey(HEX.trieste, dana))).y).toBe(0)
        expect(table.motion.track(build.from.track)).toEqual(build.to.track)
        playThrough(second)
        expect(translate(get(table, LIMIT_KEY)).x).toBe(PANEL.limitBox + PANEL.limitGap)
    })

    it('puts every style it wrote back as it was', () => {
        const motion = new TableMotion()
        const element = new FakeElement()
        element.style.setProperty('opacity', '0.5')
        motion.write(element, 'opacity', '0')
        motion.write(element, 'transform', 'scale(2)')
        motion.setOffset('piece', { x: 4, y: 0 })
        motion.settle()
        expect([...element.props]).toEqual([['opacity', '0.5']])
        expect(motion.offset('piece')).toEqual({ x: 0, y: 0 })
    })
})
