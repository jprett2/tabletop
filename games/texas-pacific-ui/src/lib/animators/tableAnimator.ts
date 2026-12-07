import { tick } from 'svelte'
import type { AnimationContext, GameStateChangeListener } from '@tabletop/frontend-components'
import { BOARD_WIDTH, centerOf } from '$lib/utils/boardGeometry.js'
import { ranchMarkerPlace } from '$lib/utils/hexLayout.js'
import {
    ACTION_ROW_KEY,
    BOARD_FRAME_KEY,
    CERTIFICATE_KEY,
    cashKey,
    cubeKey,
    playerCardKey,
    railroadCardKey,
    ranchKey,
    type Flyer,
    type MotionTarget,
    type Spot,
    type State,
    type Step,
    type TableMotion
} from './motion.svelte.js'
import {
    awardOf,
    countSteps,
    cubeChanges,
    dividendsOf,
    figureChanges,
    goWestOf,
    ranchTakenOf,
    type CubePlace
} from './plan.js'

// Contract, Animation plan. Seconds, from the start of the step's action timeline; distances in
// pixels on the motion layer, or map units for a piece on the map.

/** A step without an action (Undo, history stepped through as states) stays within 200 ms. */
export const QUICK = { pop: 0.15 }
/** A built cube, or the T&P's cube in Dallas, drops into its hex from above and settles. */
export const DROP = { height: 30, fall: 0.3, settle: 0.1 }
/** A taken Ranch marker lifts off its hex and fades; a marker flies on to its taker's card. */
export const LIFT = { rise: 28, time: 0.4, fly: 0.45 }
/** A won share's certificate moves from the auction to its buyer, shrinking as it goes. */
export const AWARD = { move: 0.5, shrink: 0.3, fade: 0.12 }
/** A payment rises where it is paid from, flies to the seat's cash and fades as it counts up. */
export const FLIGHT = { rise: 0.18, lift: 22, fly: 0.45, fade: 0.12, stagger: 0.12 }
/** A figure counts to its new value. */
export const COUNT = { time: 0.3 }

type Pose = { x: number; y: number; scale: number; opacity: number }

function pose(at: Spot, scale = 1, opacity = 1): Pose {
    return { x: at.x, y: at.y, scale, opacity }
}

function flyerTransform({ x, y, scale }: Pose): string {
    return `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale})`
}

/**
 * A flyer's pose as one object, so its tweens follow on from each other; each tween writes the
 * flyer's transform and opacity at every frame, never through reactive state.
 */
class FlyerTween {
    private readonly current: Pose

    constructor(
        private readonly motion: TableMotion,
        private readonly animationContext: AnimationContext,
        private readonly key: string,
        start: Pose
    ) {
        this.current = { ...start }
        this.write()
    }

    private write() {
        const element = this.motion.held(this.key)
        this.motion.write(element, 'transform', flyerTransform(this.current))
        this.motion.write(element, 'opacity', String(this.current.opacity))
    }

    to(target: Partial<Pose>, duration: number, position: number, ease = 'power2.inOut'): this {
        this.animationContext.actionTimeline.to(
            this.current,
            { ...target, duration, ease, onUpdate: () => this.write() },
            position
        )
        return this
    }
}

/**
 * Pattern A: tweens plain numbers and writes them on one of the table's own elements at each
 * frame, the first at once so a piece just drawn never shows before its motion; the element gets
 * its own styles back when the new state is shown.
 */
function tweenElement<V extends Record<string, number>>(
    motion: TableMotion,
    animationContext: AnimationContext,
    element: MotionTarget | undefined,
    values: V,
    target: Partial<V>,
    {
        duration,
        position,
        ease = 'power2.inOut'
    }: { duration: number; position: number; ease?: string },
    styles: (values: V) => Record<string, string>
) {
    if (!element) return
    const write = () => {
        for (const [property, value] of Object.entries(styles(values))) {
            motion.write(element, property, value)
        }
    }
    write()
    animationContext.actionTimeline.to(
        values,
        { ...target, duration, ease, onUpdate: write },
        position
    )
}

/** A figure counts from one value to another over `time` from `position`. */
function countAt(
    motion: TableMotion,
    animationContext: AnimationContext,
    key: string,
    { from, to, position }: { from: number; to: number; position: number }
) {
    for (const step of countSteps(from, to)) {
        animationContext.actionTimeline.call(
            () => motion.tick(key, step.value),
            [],
            position + step.at * COUNT.time
        )
    }
}

function travels(start: Spot, end: Spot): boolean {
    return start.x !== end.x || start.y !== end.y
}

/** When a payment rising at `rises` lands on the seat's cash. */
function landsAt(rises: number, start: Spot, end: Spot): number {
    return rises + FLIGHT.rise + (travels(start, end) ? FLIGHT.fly : 0)
}

/**
 * A payment rises where it is paid from and flies to the seat's cash, or, with nowhere to fly
 * from, rises at the cash itself; returns when it lands.
 */
function flyPayment(
    motion: TableMotion,
    animationContext: AnimationContext,
    { key, start, end, rises }: { key: string; start: Spot; end: Spot; rises: number }
): number {
    const flies = travels(start, end)
    const lands = landsAt(rises, start, end)
    const tween = new FlyerTween(motion, animationContext, key, pose(start, 1, 0)).to(
        { opacity: 1, y: start.y - FLIGHT.lift },
        FLIGHT.rise,
        rises,
        'power1.out'
    )
    if (flies) {
        tween.to({ x: end.x, y: end.y, scale: 0.8 }, FLIGHT.fly, rises + FLIGHT.rise, 'power2.in')
    }
    tween.to({ opacity: 0 }, FLIGHT.fade, lands)
    return lands
}

type Moves = ((context: AnimationContext) => void)[]

/** When each seat's cash starts to count: once what it is paid has landed. */
type CashAt = Map<string, number>

/**
 * Contract, Animation plan: every change on the approved plan, through the platform's state-change
 * animator, from the step's states and the action's own record. With reduced motion, with no table
 * drawn and once a newer state has ended the motion every change is instant; without an action
 * (Undo, history stepped through as states) only the cubes pop, within 200 ms.
 */
export function tableAnimator(motion: TableMotion): GameStateChangeListener<State> {
    return async (step: Step) => {
        const { from, to, animationContext } = step
        if (!from) return
        const mode = motion.begin(step)
        if (mode === 'still') return
        motion.follow(animationContext, step.kind)

        const cubes = cubeChanges(from, to)
        if (cubes.arriving.length + cubes.leaving.length > 0) {
            motion.showBoard(to)
            await tick()
            if (motion.interrupted) return
            for (const cube of cubes.arriving) {
                if (mode === 'cinematic') dropCube(motion, animationContext, cube)
                else popCube(motion, animationContext, cube)
            }
        }
        if (mode !== 'cinematic') return

        const flyers: Flyer[] = []
        const moves: Moves = []
        const cashAt: CashAt = new Map()
        const landingAt = cubes.arriving.length > 0 ? DROP.fall + DROP.settle : 0

        planRanch(motion, step, flyers, moves)
        planAward(motion, step, flyers, moves, cashAt)
        planGoWest(motion, step, flyers, moves, cashAt)
        planDividends(motion, step, flyers, moves, cashAt)

        // Each figure the step changes counts to its new value where it shows: a seat's cash once
        // its payment has landed, any other once the cube has.
        for (const change of figureChanges(from, to)) {
            moves.push((context) =>
                countAt(motion, context, change.key, {
                    from: change.from,
                    to: change.to,
                    position: cashAt.get(change.key) ?? landingAt
                })
            )
        }

        if (flyers.length > 0) {
            motion.show(flyers)
            await tick()
            if (motion.interrupted) return
        }
        for (const move of moves) move(animationContext)
    }
}

function dropCube(motion: TableMotion, animationContext: AnimationContext, cube: CubePlace) {
    tweenElement(
        motion,
        animationContext,
        motion.held(cubeKey(cube.hexId, cube.railroadId)),
        { y: -DROP.height, opacity: 0 },
        { y: 0, opacity: 1 },
        { duration: DROP.fall, position: 0, ease: 'bounce.out' },
        ({ y, opacity }) => ({ transform: `translate(0px, ${y}px)`, opacity: String(opacity) })
    )
}

function popCube(motion: TableMotion, animationContext: AnimationContext, cube: CubePlace) {
    tweenElement(
        motion,
        animationContext,
        motion.held(cubeKey(cube.hexId, cube.railroadId)),
        { scale: 0 },
        { scale: 1 },
        { duration: QUICK.pop, position: 0, ease: 'back.out(2)' },
        ({ scale }) => ({ transform: `scale(${scale})` })
    )
}

// A taken Ranch marker lifts off its hex and fades; where the taker's card shows, a marker flies
// on to it.
function planRanch(motion: TableMotion, { from, action }: Step, flyers: Flyer[], moves: Moves) {
    const taken = ranchTakenOf(action)
    if (!taken || !from) return
    const centre = centerOf(taken.hexId)
    const place = ranchMarkerPlace(
        from.railroads.some((railroad) => railroad.track.includes(taken.hexId))
    )
    // The flying marker shows where the lifted one fades.
    const spot = motion.boardSpot({ x: centre.x, y: centre.y + place.y - LIFT.rise }, BOARD_WIDTH)
    const start = spot && motion.within(BOARD_FRAME_KEY, spot) ? spot : undefined
    const end = motion.centre(playerCardKey(taken.playerId))
    const key = `taken:${taken.hexId}`
    if (start && end) flyers.push({ key, kind: 'ranch', at: start })
    moves.push((context) => {
        tweenElement(
            motion,
            context,
            motion.held(ranchKey(taken.hexId)),
            { y: 0, opacity: 1 },
            { y: -LIFT.rise, opacity: 0 },
            { duration: LIFT.time, position: 0, ease: 'power1.in' },
            ({ y, opacity }) => ({ transform: `translate(0px, ${y}px)`, opacity: String(opacity) })
        )
        if (start && end) {
            new FlyerTween(motion, context, key, pose(start, 1, 0))
                .to({ opacity: 1 }, LIFT.time / 2, LIFT.time / 2, 'power1.out')
                .to({ x: end.x, y: end.y, scale: 0.7 }, LIFT.fly, LIFT.time, 'power2.in')
                .to({ opacity: 0 }, FLIGHT.fade, LIFT.time + LIFT.fly)
        }
    })
}

// A share won at auction: the drawn certificate moves to its buyer's card, or to its railroad's
// card where the buyer's does not show; without a certificate on screen, a share flies from the
// action row. The buyer's cash counts down as it lands.
function planAward(
    motion: TableMotion,
    { action }: Step,
    flyers: Flyer[],
    moves: Moves,
    cashAt: CashAt
) {
    const award = awardOf(action)
    if (!award) return
    const end =
        motion.centre(playerCardKey(award.buyerId)) ??
        motion.centre(railroadCardKey(award.railroadId))
    if (!end) return
    const lands = AWARD.move
    cashAt.set(cashKey(award.buyerId), lands)
    const certificate = motion.box(CERTIFICATE_KEY)
    if (certificate) {
        const dx = end.x - (certificate.left + certificate.width / 2)
        const dy = end.y - (certificate.top + certificate.height / 2)
        moves.push((context) =>
            tweenElement(
                motion,
                context,
                motion.element(CERTIFICATE_KEY),
                { t: 0 },
                { t: 1 },
                { duration: AWARD.move, position: 0, ease: 'power2.inOut' },
                ({ t }) => ({
                    transform: `translate(${dx * t}px, ${dy * t}px) scale(${1 - (1 - AWARD.shrink) * t})`,
                    opacity: String(t < 0.85 ? 1 : (1 - t) / 0.15)
                })
            )
        )
        return
    }
    const start = motion.centre(ACTION_ROW_KEY)
    if (!start) return
    const key = `share:${award.railroadId}`
    flyers.push({ key, kind: 'share', railroadId: award.railroadId, at: start })
    moves.push((context) => {
        new FlyerTween(motion, context, key, pose(start))
            .to({ x: end.x, y: end.y, scale: 0.7 }, AWARD.move, 0)
            .to({ opacity: 0 }, AWARD.fade, AWARD.move)
    })
}

// Going West: each holder's "+$n" rises from the railroad's card and flies to their cash.
function planGoWest(
    motion: TableMotion,
    { action }: Step,
    flyers: Flyer[],
    moves: Moves,
    cashAt: CashAt
) {
    const west = goWestOf(action)
    if (!west) return
    const from = motion.centre(railroadCardKey(west.railroadId))
    planPayments(motion, west.payments, () => from, flyers, moves, cashAt, 'west')
}

// General Dividends: each player's "+$n" rises at their cash, which counts up.
function planDividends(
    motion: TableMotion,
    { action }: Step,
    flyers: Flyer[],
    moves: Moves,
    cashAt: CashAt
) {
    planPayments(motion, dividendsOf(action), (end) => end, flyers, moves, cashAt, 'dividend')
}

function planPayments(
    motion: TableMotion,
    payments: readonly { playerId: string; amount: number }[],
    startFor: (end: Spot) => Spot | undefined,
    flyers: Flyer[],
    moves: Moves,
    cashAt: CashAt,
    kind: string
) {
    payments.forEach((payment, index) => {
        const key = `${kind}:${payment.playerId}`
        const end = motion.centre(cashKey(payment.playerId))
        const start = end ? startFor(end) : undefined
        const rises = index * FLIGHT.stagger
        if (!start || !end) {
            cashAt.set(cashKey(payment.playerId), rises)
            return
        }
        cashAt.set(cashKey(payment.playerId), landsAt(rises, start, end))
        flyers.push({ key, kind: 'figure', text: `+$${payment.amount}`, at: start })
        moves.push((context) => flyPayment(motion, context, { key, start, end, rises }))
    })
}
