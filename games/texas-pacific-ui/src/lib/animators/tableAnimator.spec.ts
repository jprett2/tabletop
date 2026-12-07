import { afterEach, describe, expect, it, vi } from 'vitest'
import { AnimationContext, type GameStateChangeListener } from '@tabletop/frontend-components'
import {
    ActionType,
    DALLAS,
    RAILROAD_IDS,
    RailroadId,
    buildChoices,
    isBuildTrack,
    takeableRanches
} from '@tabletop/texas-pacific'
import { BOARD_HEIGHT, BOARD_WIDTH, centerOf } from '$lib/utils/boardGeometry.js'
import { ranchMarkerPlace } from '$lib/utils/hexLayout.js'
import { cardView } from '$lib/utils/cards.js'
import {
    act,
    hydrated,
    openedTable,
    startTable,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import {
    lastStepOf,
    stepOf,
    stepsBetween,
    type TransitionStep
} from '$lib/testing/transitionSteps.js'
import {
    ACTION_ROW_KEY,
    BOARD_FRAME_KEY,
    BOARD_KEY,
    CERTIFICATE_KEY,
    TableMotion,
    cashKey,
    cubeKey,
    incomeKey,
    playerCardKey,
    railroadCardKey,
    ranchKey,
    trackKey,
    treasuryKey,
    type Box,
    type MotionTarget,
    type State
} from './motion.svelte.js'
import { AWARD, COUNT, DROP, FLIGHT, LIFT, QUICK, tableAnimator } from './tableAnimator.js'

// The harness's saved games, read by Vite's glob rather than from the file system.
const scenarios = import.meta.glob<PlayedTable>('../../scenarios/*.json', {
    eager: true,
    import: 'default'
})

function scenario(name: string): PlayedTable {
    const file = scenarios[`../../scenarios/${name}.json`]
    if (!file) throw Error(`No scenario ${name}`)
    return structuredClone(file)
}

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
 * The table drawn for a state: the layer, the map at one pixel a map unit, the action row, a
 * player card and its cash per seat, a card per railroad, the state's cubes and Ranch markers,
 * and, on a desktop auction, the drawn certificate.
 */
function drawn(
    state: State,
    { live = () => 0, certificate = false }: { live?: () => number; certificate?: boolean } = {}
): Drawn {
    const motion = new TableMotion(live)
    const elements = new Map<string, FakeElement>()
    const put = (key: string, rect: Box) => {
        const element = new FakeElement(rect)
        elements.set(key, element)
        motion.register(key, element)
        return element
    }
    motion.setLayer(new FakeElement({ left: 0, top: 0, width: 4000, height: 4000 }))
    put(BOARD_KEY, { left: 0, top: 0, width: BOARD_WIDTH, height: BOARD_HEIGHT })
    put(BOARD_FRAME_KEY, { left: 0, top: 0, width: BOARD_WIDTH, height: BOARD_HEIGHT })
    put(ACTION_ROW_KEY, { left: 0, top: 10, width: 600, height: 40 })
    if (certificate) put(CERTIFICATE_KEY, { left: 10, top: 12, width: 84, height: 56 })
    state.players.forEach((player, index) => {
        put(playerCardKey(player.playerId), {
            left: 3000,
            top: 100 + index * 120,
            width: 240,
            height: 100
        })
        put(cashKey(player.playerId), { left: 3180, top: 110 + index * 120, width: 50, height: 20 })
    })
    RAILROAD_IDS.forEach((railroadId, index) => {
        put(railroadCardKey(railroadId), { left: 200 * index, top: 1500, width: 190, height: 90 })
    })
    for (const hexId of state.ranchesOnMap) put(ranchKey(hexId), { ...noBox })
    drawCubes({ motion, elements }, state)
    return { motion, elements }
}

const noBox = { left: 0, top: 0, width: 20, height: 20 }

/** Draws the cubes a state holds that are not drawn yet, as the map would once it shows them. */
function drawCubes({ motion, elements }: Drawn, state: State) {
    for (const railroad of state.railroads) {
        for (const hexId of railroad.track) {
            const key = cubeKey(hexId, railroad.id)
            if (elements.has(key)) continue
            const element = new FakeElement()
            elements.set(key, element)
            motion.register(key, element)
        }
    }
}

/** Draws the flyers the layer would draw for the motion's flyers, once they mount. */
function drawFlyers({ motion, elements }: Drawn) {
    for (const flyer of motion.flyers) {
        if (elements.has(flyer.key)) continue
        const element = new FakeElement()
        elements.set(flyer.key, element)
        motion.register(flyer.key, element)
    }
}

function get(table: Drawn, key: string): FakeElement {
    const element = table.elements.get(key)
    if (!element) throw Error(`Nothing drawn for ${key}`)
    return element
}

/** Hides an element, as one off screen or in a closed drawer is. */
function hide(table: Drawn, key: string) {
    get(table, key).rect = { left: 0, top: 0, width: 0, height: 0 }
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

/**
 * Plays a step to the listener with the timeline paused, as the platform builds it; the flyers
 * the step shows are drawn as the layer would draw them while the listener waits for them.
 */
async function play(
    table: Drawn,
    listener: GameStateChangeListener<State>,
    {
        from,
        to,
        action
    }: Pick<TransitionStep, 'from' | 'to'> & { action?: TransitionStep['action'] },
    kind: Kind = action ? 'own-action' : 'undo'
): Promise<AnimationContext> {
    const animationContext = new AnimationContext()
    animationContext.actionTimeline.pause()
    opened.push(animationContext)
    const playing = listener({ kind, from, to, action, animationContext })
    // The map draws the step's cubes, and the layer its flyers, once the listener has shown them.
    for (let turn = 0; turn < 10; turn++) {
        drawCubes(table, to)
        drawFlyers(table)
        await Promise.resolve()
    }
    await playing
    return animationContext
}

function playTo(animationContext: AnimationContext, time: number) {
    animationContext.actionTimeline.time(time)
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

function scale(element: FakeElement): number {
    const match = /scale\((-?[\d.]+)\)/.exec(element.props.get('transform') ?? '')
    return match ? Number(match[1]) : NaN
}

// The GH&H's first build in the first round, after the initial auctions, into a hex that adds to
// its income.
function buildStep(): TransitionStep {
    const choosing = act(openedTable(), {
        type: ActionType.ChooseTrack,
        railroadId: RailroadId.GHH
    })
    const steps = buildChoices(hydrated(choosing), RailroadId.GHH, 0).map((hexId) =>
        stepOf(
            choosing,
            act(choosing, { type: ActionType.BuildTrack, hexId }),
            ActionType.BuildTrack
        )
    )
    const paying = steps.find(
        (step) => isBuildTrack(step.action) && (step.action.metadata?.incomeGain ?? 0) > 0
    )
    if (!paying) throw Error('No first build adds to the GH&H’s income')
    return paying
}

// The GH&H's initial auction won by Dana for $5.
function awardStep(): TransitionStep {
    const [award] = stepsBetween(startTable(4), openedTable()).filter(
        (step) => step.action.type === ActionType.AwardShare
    )
    if (!award) throw Error('No share was awarded')
    return award
}

// The sixth Ranch marker taken, which opens the T&P: the Ranch Decision's step and the opening's.
function sixthRanch(): { ranch: TransitionStep; opening: TransitionStep } {
    const before = scenario('ranch-five-taken')
    const [hexId] = takeableRanches(hydrated(before))
    const after = act(before, { type: ActionType.ChooseRanch, hexId })
    return {
        ranch: stepOf(before, after, ActionType.ChooseRanch),
        opening: stepOf(before, after, ActionType.OpenTexasPacific)
    }
}

// The hex whose Ranch marker the step takes.
function takenHex(step: TransitionStep): string {
    const [hexId] = step.from.ranchesOnMap.filter((id) => !step.to.ranchesOnMap.includes(id))
    if (!hexId) throw Error('No Ranch marker was taken')
    return hexId
}

function goWestStep(): TransitionStep {
    const before = scenario('go-west-offered')
    return stepOf(before, act(before, { type: ActionType.GoWest }), ActionType.GoWest)
}

function dividendsStep(): TransitionStep {
    return lastStepOf(scenario('general-dividends'), ActionType.PayGeneralDividends)
}

describe('the table animator: cubes', () => {
    it('drops a built cube into its hex: drawn ahead of the state, from above and unseen, landing in its hex', async () => {
        const step = buildStep()
        const table = drawn(step.from)
        const animationContext = await play(table, tableAnimator(table.motion), step)
        // The map draws the step's board at once, so the new cube mounts before it moves.
        expect(table.motion.board(step.from)).toBe(step.to)
        const hexId = step.to.railroad(RailroadId.GHH).track.at(-1) ?? ''
        const cube = get(table, cubeKey(hexId, RailroadId.GHH))
        expect(translate(cube).y).toBe(-DROP.height)
        expect(cube.props.get('opacity')).toBe('0')
        playThrough(animationContext)
        expect(translate(cube).y).toBe(0)
        expect(cube.props.get('opacity')).toBe('1')
        table.motion.settle()
        expect(cube.props.size).toBe(0)
        expect(table.motion.board(step.from)).toBe(step.from)
    })

    it('pops a cube in within 200 ms without an action, and takes one away at once', async () => {
        const step = buildStep()
        const table = drawn(step.from)
        const listener = tableAnimator(table.motion)
        const forward = await play(table, listener, { from: step.from, to: step.to })
        expect(forward.actionTimeline.duration()).toBeLessThanOrEqual(0.2)
        expect(QUICK.pop).toBeLessThanOrEqual(0.2)
        const hexId = step.to.railroad(RailroadId.GHH).track.at(-1) ?? ''
        expect(scale(get(table, cubeKey(hexId, RailroadId.GHH)))).toBe(0)
        expect(table.motion.flyers).toEqual([])
        table.motion.settle()
        const back = await play(table, listener, { from: step.to, to: step.from })
        expect(back.actionTimeline.duration()).toBe(0)
        expect(table.motion.board(step.to)).toBe(step.from)
    })

    it('drops the T&P’s cube on Dallas as it opens', async () => {
        const { opening } = sixthRanch()
        expect(opening.from.railroad(RailroadId.TP).track).toEqual([])
        const table = drawn(opening.from)
        const animationContext = await play(table, tableAnimator(table.motion), opening)
        const cube = get(table, cubeKey(DALLAS, RailroadId.TP))
        expect(translate(cube).y).toBe(-DROP.height)
        expect(cube.props.get('opacity')).toBe('0')
        playThrough(animationContext)
        expect(translate(cube).y).toBe(0)
        expect(cube.props.get('opacity')).toBe('1')
    })

    it('counts the card’s Track down, its Income up and its treasury down once the cube has landed', async () => {
        const step = buildStep()
        const table = drawn(step.from)
        const animationContext = await play(table, tableAnimator(table.motion), step)
        const id = RailroadId.GHH
        const before = cardView(step.from, id)
        const after = cardView(step.to, id)
        expect(after.cubesLeft).toBe(before.cubesLeft - 1)
        expect(after.income).toBeGreaterThan(before.income)
        expect(after.treasury).toBeLessThan(before.treasury)
        const motion = table.motion
        const keys = [trackKey(id), incomeKey(id), treasuryKey(id)]
        expect(animationContext.actionTimeline.duration()).toBeCloseTo(
            DROP.fall + DROP.settle + COUNT.time
        )
        // Before the cube lands every figure reads as the shown state has it.
        playTo(animationContext, DROP.fall + DROP.settle - 0.01)
        expect(keys.map((key) => motion.shown(key, -1))).toEqual([-1, -1, -1])
        playThrough(animationContext)
        expect(keys.map((key) => motion.shown(key, -1))).toEqual([
            after.cubesLeft,
            after.income,
            after.treasury
        ])
        motion.settle()
        expect(keys.map((key) => motion.shown(key, -1))).toEqual([-1, -1, -1])
    })
})

describe('the table animator: a Ranch marker taken', () => {
    it('lifts the marker off its hex and fades it, a marker flying on to the taker’s card', async () => {
        const { ranch } = sixthRanch()
        const hexId = takenHex(ranch)
        const table = drawn(ranch.from)
        const animationContext = await play(table, tableAnimator(table.motion), ranch)
        const marker = get(table, ranchKey(hexId))
        expect(translate(marker).y).toBe(0)
        expect(marker.props.get('opacity')).toBe('1')
        const [flyer] = table.motion.flyers
        // It shows where the lifted marker fades (the map is drawn at a pixel a map unit here).
        const centre = centerOf(hexId)
        const place = ranchMarkerPlace(true)
        expect(flyer).toMatchObject({
            kind: 'ranch',
            at: { x: centre.x, y: centre.y + place.y - LIFT.rise }
        })
        playThrough(animationContext)
        expect(translate(marker).y).toBe(-LIFT.rise)
        expect(marker.props.get('opacity')).toBe('0')
        // The marker lands on the taker's card.
        const card = get(table, playerCardKey(ranch.action.playerId ?? '')).rect
        const flown = get(table, flyer?.key ?? '')
        expect(translate(flown)).toEqual({
            x: card.left + card.width / 2,
            y: card.top + card.height / 2
        })
        expect(flown.props.get('opacity')).toBe('0')
        table.motion.settle()
        expect(marker.props.size).toBe(0)
    })

    it('only lifts the marker where the taker’s card does not show', async () => {
        const { ranch } = sixthRanch()
        const table = drawn(ranch.from)
        hide(table, playerCardKey(ranch.action.playerId ?? ''))
        const animationContext = await play(table, tableAnimator(table.motion), ranch)
        expect(table.motion.flyers).toEqual([])
        expect(animationContext.actionTimeline.duration()).toBeCloseTo(LIFT.time)
    })
})

describe('the table animator: a share won at auction', () => {
    it('moves the drawn certificate to its buyer’s card, the buyer’s cash counting down as it lands', async () => {
        const step = awardStep()
        const table = drawn(step.from, { certificate: true })
        const animationContext = await play(table, tableAnimator(table.motion), step)
        // Dana opened the GH&H at $5 and every other seat passed.
        const buyer = 'dana'
        const certificate = get(table, CERTIFICATE_KEY)
        expect(table.motion.flyers).toEqual([])
        playTo(animationContext, AWARD.move - 0.01)
        expect(table.motion.shown(cashKey(buyer), -1)).toBe(-1)
        playThrough(animationContext)
        const card = get(table, playerCardKey(buyer)).rect
        const start = certificate.rect
        expect(translate(certificate).x).toBeCloseTo(
            card.left + card.width / 2 - (start.left + start.width / 2)
        )
        expect(translate(certificate).y).toBeCloseTo(
            card.top + card.height / 2 - (start.top + start.height / 2)
        )
        expect(scale(certificate)).toBeCloseTo(AWARD.shrink)
        expect(certificate.props.get('opacity')).toBe('0')
        expect(table.motion.shown(cashKey(buyer), -1)).toBe(step.to.getPlayerState(buyer).cash)
        expect(step.to.getPlayerState(buyer).cash).toBeLessThan(
            step.from.getPlayerState(buyer).cash
        )
    })

    it('without a certificate on screen flies a share from the action row, to the railroad’s card where the buyer’s does not show', async () => {
        const step = awardStep()
        const table = drawn(step.from)
        hide(table, playerCardKey('dana'))
        const animationContext = await play(table, tableAnimator(table.motion), step)
        const [flyer] = table.motion.flyers
        expect(flyer).toMatchObject({ kind: 'share', railroadId: RailroadId.GHH })
        playThrough(animationContext)
        const card = get(table, railroadCardKey(RailroadId.GHH)).rect
        expect(translate(get(table, flyer?.key ?? ''))).toEqual({
            x: card.left + card.width / 2,
            y: card.top + card.height / 2
        })
    })
})

describe('the table animator: payments', () => {
    it('Go West: each holder’s "+$n" rises from the railroad’s card and flies to their cash, which counts up as it lands', async () => {
        const step = goWestStep()
        const table = drawn(step.from)
        const animationContext = await play(table, tableAnimator(table.motion), step)
        const payouts = step.to.players.filter(
            (player) => player.cash > step.from.getPlayerState(player.playerId).cash
        )
        expect(payouts.length).toBeGreaterThan(0)
        expect(table.motion.flyers.map((flyer) => flyer.kind)).toEqual(payouts.map(() => 'figure'))
        playThrough(animationContext)
        for (const player of payouts) {
            const flown = get(table, `west:${player.playerId}`)
            const cash = get(table, cashKey(player.playerId)).rect
            expect(translate(flown)).toEqual({
                x: cash.left + cash.width / 2,
                y: cash.top + cash.height / 2
            })
            expect(table.motion.shown(cashKey(player.playerId), -1)).toBe(player.cash)
            const flyer = table.motion.flyers.find((one) => one.key === `west:${player.playerId}`)
            const paid = player.cash - step.from.getPlayerState(player.playerId).cash
            expect(flyer).toMatchObject({ text: `+$${paid}` })
        }
    })

    it('General Dividends: each player’s "+$n" rises at their cash, which counts up to its new total', async () => {
        const step = dividendsStep()
        const table = drawn(step.from)
        const animationContext = await play(table, tableAnimator(table.motion), step)
        const paid = step.to.players.filter(
            (player) => player.cash > step.from.getPlayerState(player.playerId).cash
        )
        expect(paid.length).toBeGreaterThan(1)
        expect(table.motion.flyers).toHaveLength(paid.length)
        for (const player of paid) {
            const before = step.from.getPlayerState(player.playerId).cash
            expect(table.motion.shown(cashKey(player.playerId), -1)).toBe(-1)
            const flyer = table.motion.flyers.find(
                (one) => one.key === `dividend:${player.playerId}`
            )
            expect(flyer).toMatchObject({ kind: 'figure', text: `+$${player.cash - before}` })
        }
        playThrough(animationContext)
        for (const player of paid) {
            const cash = get(table, cashKey(player.playerId)).rect
            const flown = get(table, `dividend:${player.playerId}`)
            // It rose where it was paid, over the cash itself.
            expect(translate(flown)).toEqual({
                x: cash.left + cash.width / 2,
                y: cash.top + cash.height / 2 - FLIGHT.lift
            })
            expect(table.motion.shown(cashKey(player.playerId), -1)).toBe(player.cash)
        }
    })
})

describe('the table animator: reduced motion, no table, and a new state', () => {
    it('makes every change at once with reduced motion, even with an action', async () => {
        reduceMotion()
        const step = buildStep()
        const table = drawn(step.from)
        const animationContext = await play(table, tableAnimator(table.motion), step)
        expect(animationContext.actionTimeline.duration()).toBe(0)
        expect(table.motion.flyers).toEqual([])
        expect(table.motion.board(step.from)).toBe(step.from)
        expect([...table.elements.values()].every((element) => element.props.size === 0)).toBe(true)
    })

    it('moves nothing while no table is drawn', async () => {
        const step = dividendsStep()
        const table = drawn(step.from)
        table.motion.setLayer(undefined)
        const animationContext = await play(table, tableAnimator(table.motion), step)
        expect(animationContext.actionTimeline.duration()).toBe(0)
        expect(table.motion.flyers).toEqual([])
    })

    it('ends a playing step at once when a newer state of the live game arrives, and moves nothing more until it is shown', async () => {
        let live = 10
        const { ranch, opening } = sixthRanch()
        const table = drawn(ranch.from, { live: () => live })
        const listener = tableAnimator(table.motion)
        const animationContext = await play(table, listener, ranch, 'other-action')
        expect(table.motion.flyers.length).toBeGreaterThan(0)
        animationContext.actionTimeline.paused(false)
        const started = performance.now()
        const playing = animationContext.play()
        await new Promise((resolve) => setTimeout(resolve, 30))
        live = 11
        await playing
        expect(performance.now() - started).toBeLessThan(1000)
        expect(table.motion.interrupted).toBe(true)
        expect(table.motion.flyers).toEqual([])
        expect([...get(table, ranchKey(takenHex(ranch))).props.keys()]).toEqual([])

        // The rest of the change moves nothing; the next state shown moves again.
        const rest = await play(table, listener, opening, 'other-action')
        expect(rest.actionTimeline.duration()).toBe(0)
        table.motion.settle()
        const next = await play(table, listener, opening, 'other-action')
        expect(next.actionTimeline.duration()).toBeGreaterThan(0)
    })

    it('a newer state already waiting when a step begins leaves the step still', async () => {
        let live = 10
        const { ranch, opening } = sixthRanch()
        const table = drawn(ranch.from, { live: () => live })
        const listener = tableAnimator(table.motion)
        await play(table, listener, ranch, 'other-action')
        live = 11
        const second = await play(table, listener, opening, 'other-action')
        expect(second.actionTimeline.duration()).toBe(0)
        expect(table.motion.interrupted).toBe(true)
    })

    it('history replay is not ended by the live game moving on', async () => {
        let live = 10
        const { ranch, opening } = sixthRanch()
        const table = drawn(ranch.from, { live: () => live })
        const listener = tableAnimator(table.motion)
        await play(table, listener, ranch, 'history')
        live = 11
        const second = await play(table, listener, opening, 'history')
        expect(second.actionTimeline.duration()).toBeGreaterThan(0)
        expect(table.motion.interrupted).toBe(false)
    })

    it('drops a step still being built when the motion is ended, keeping the cubes it drew', async () => {
        const step = buildStep()
        const table = drawn(step.from)
        const animationContext = await play(table, tableAnimator(table.motion), step)
        table.motion.interrupt()
        expect(animationContext.actionTimeline.duration()).toBe(0)
        expect(table.motion.flyers).toEqual([])
        // The cubes the step drew stay until the state draws them.
        expect(table.motion.board(step.from)).toBe(step.to)
    })
})

describe('the motion layer’s registry', () => {
    it('finds an element only where the player can see it, and lets it go when it is removed', () => {
        const motion = new TableMotion()
        motion.setLayer(new FakeElement({ left: 0, top: 0, width: 390, height: 844 }))
        const offscreen = new FakeElement({ left: 400, top: 0, width: 30, height: 20 })
        const onscreen = new FakeElement({ left: 100, top: 10, width: 30, height: 20 })
        const unregister = motion.register(cashKey('dana'), offscreen)
        expect(motion.element(cashKey('dana'))).toBeUndefined()
        motion.register(cashKey('dana'), onscreen)
        expect(motion.element(cashKey('dana'))).toBe(onscreen)
        expect(motion.centre(cashKey('dana'))).toEqual({ x: 115, y: 20 })
        unregister()
        expect(motion.held(cashKey('dana'))).toBe(onscreen)
    })

    it('reads a box whose sides are getters, as a DOMRect’s are', () => {
        class Rect {
            constructor(
                private readonly x: number,
                private readonly y: number
            ) {}
            get left() {
                return this.x
            }
            get top() {
                return this.y
            }
            get width() {
                return 40
            }
            get height() {
                return 20
            }
        }
        const motion = new TableMotion()
        motion.setLayer(new FakeElement({ left: 10, top: 10, width: 390, height: 844 }))
        const element = new FakeElement()
        motion.register(cashKey('rhys'), element, () => new Rect(110, 60))
        expect(motion.centre(cashKey('rhys'))).toEqual({ x: 120, y: 60 })
    })

    it('puts every style it wrote back as it was', () => {
        const motion = new TableMotion()
        const element = new FakeElement()
        element.style.setProperty('transform', 'rotate(1deg)')
        motion.write(element, 'transform', 'scale(2)')
        motion.write(element, 'transform', 'scale(3)')
        motion.write(element, 'opacity', '0')
        motion.settle()
        expect([...element.props]).toEqual([['transform', 'rotate(1deg)']])
    })
})
