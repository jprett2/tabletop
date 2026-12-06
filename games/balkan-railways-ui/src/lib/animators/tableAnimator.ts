import { tick } from 'svelte'
import type { AnimationContext, GameStateChangeListener } from '@tabletop/frontend-components'
import type { Point } from '@tabletop/common'
import { RULE_TABLES } from '@tabletop/balkan-railways'
import { BOARD_WIDTH, hexCenter } from '$lib/utils/boardGeometry.js'
import { PANEL } from '$lib/utils/marginPanel.js'
import {
    LIMIT_KEY,
    cardKey,
    cubeKey,
    incomeKey,
    loansKey,
    locomotiveKey,
    playerKey,
    routeLightKey,
    type Flyer,
    type MotionTarget,
    type Spot,
    type State,
    type Step,
    type TableMotion
} from './motion.svelte.js'
import {
    buildLimitStep,
    cardChanges,
    countSteps,
    cubeChanges,
    incomeChanges,
    loanChanges,
    locomotiveChanges,
    playersOut,
    routeOf,
    type CubePlace,
    type FigureChange
} from './plan.js'

// Contract, Animation plan. Seconds, from the start of the step's action timeline; distances in
// map units on the board, pixels on the motion layer.

/** A step without an action (Undo, history stepped through as states) stays within 200 ms. */
export const QUICK = { pop: 0.15 }
/** Each built cube drops into its hex from above, in the order placed. */
export const DROP = { height: 26, fall: 0.32, stagger: 0.12 }
/** A locomotive slides to its new place; one whose player is out lifts off and fades. */
export const LOCOMOTIVE = { slide: 0.45, leave: 0.4, lift: 14 }
/** The build limit marker steps to the next box. */
export const LIMIT = { step: 0.35 }
/** An income figure counts up; taken loans tick up. */
export const COUNT = { time: 0.4 }
/** A bought card turns edge-on and back, showing its owner's chip; a card paid out greys. */
export const CARD = { half: 0.16, grey: 0.35 }
/** The Orient Express route's railways light in order; then each gain rises to its income. */
export const ROUTE = { gap: 0.22, light: 0.25 }
export const FLIGHT = { rise: 0.18, lift: 22, fly: 0.5, fade: 0.12, stagger: 0.12 }
/** A player who is out: their card greys. */
export const OUT = { grey: 0.4 }

type Moves = ((context: AnimationContext) => void)[]

/**
 * Tweens plain numbers and writes them as styles on every element given at each frame, the
 * first at once so a piece just drawn never shows before its motion; the elements get their own
 * styles back when the new state is shown.
 */
function tweenElements<V extends Record<string, number>>(
    motion: TableMotion,
    animationContext: AnimationContext,
    elements: readonly MotionTarget[],
    values: V,
    target: Partial<V>,
    {
        duration,
        position,
        ease = 'power2.inOut'
    }: { duration: number; position: number; ease?: string },
    styles: (values: V) => Record<string, string>
) {
    if (elements.length === 0) return
    const write = () => {
        for (const [property, value] of Object.entries(styles(values))) {
            for (const element of elements) motion.write(element, property, value)
        }
    }
    write()
    animationContext.actionTimeline.to(
        values,
        { ...target, duration, ease, onUpdate: write },
        position
    )
}

/** Slides a map piece by so many map units, on from wherever an earlier step left it. */
function slide(
    motion: TableMotion,
    animationContext: AnimationContext,
    key: string,
    by: Point,
    timing: { duration: number; position: number }
) {
    const start = motion.offset(key)
    const end = { x: start.x + by.x, y: start.y + by.y }
    motion.setOffset(key, end)
    tweenElements(
        motion,
        animationContext,
        motion.all(key),
        { ...start },
        end,
        timing,
        ({ x, y }) => ({
            transform: `translate(${x}px, ${y}px)`
        })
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

/** A colour on its way from one token to another, `share` of the way. */
function between(from: string, to: string, share: number): string {
    return `color-mix(in srgb, var(${to}) ${(share * 100).toFixed(1)}%, var(${from}))`
}

/**
 * Contract, Animation plan: every change on the approved plan, through the platform's
 * state-change animator, from the step's states and the action's own record. With reduced motion,
 * with no table drawn and once a newer state has ended the motion every change is instant;
 * without an action (Undo, history stepped through as states) only the cubes pop, within 200 ms.
 * A silent swap reaches no listener, so it moves nothing.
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
            motion.showTrack(to.track)
            await tick()
            if (motion.interrupted) return
            cubes.arriving.forEach((cube, index) => {
                if (mode === 'cinematic') dropCube(motion, animationContext, cube, index)
                else popCube(motion, animationContext, cube)
            })
        }
        if (mode !== 'cinematic') return

        const landed =
            cubes.arriving.length > 0 ? (cubes.arriving.length - 1) * DROP.stagger + DROP.fall : 0
        const flyers: Flyer[] = []
        const moves: Moves = []
        const counted = new Set<string>()

        const route = planRoute(motion, step, flyers, moves, counted)
        if (route) {
            motion.lightRoute(route)
            await tick()
            if (motion.interrupted) return
        }
        planLocomotives(motion, step, moves)
        planBuildLimit(motion, step, moves)
        planCards(motion, step, landed, moves)
        planPlayersOut(motion, step, moves)

        for (const change of incomeChanges(from, to)) {
            if (counted.has(change.playerId)) continue
            moves.push((context) => countIncome(motion, context, change, landed))
        }
        for (const change of loanChanges(from, to)) {
            moves.push((context) => countLoans(motion, context, change, landed))
        }

        if (flyers.length > 0) {
            motion.show(flyers)
            await tick()
            if (motion.interrupted) return
        }
        for (const move of moves) move(animationContext)
    }
}

function dropCube(
    motion: TableMotion,
    animationContext: AnimationContext,
    cube: CubePlace,
    index: number
) {
    tweenElements(
        motion,
        animationContext,
        motion.all(cubeKey(cube.hexId, cube.playerId)),
        { y: -DROP.height, opacity: 0 },
        { y: 0, opacity: 1 },
        { duration: DROP.fall, position: index * DROP.stagger, ease: 'bounce.out' },
        ({ y, opacity }) => ({ transform: `translate(0px, ${y}px)`, opacity: String(opacity) })
    )
}

function popCube(motion: TableMotion, animationContext: AnimationContext, cube: CubePlace) {
    tweenElements(
        motion,
        animationContext,
        motion.all(cubeKey(cube.hexId, cube.playerId)),
        { scale: 0 },
        { scale: 1 },
        { duration: QUICK.pop, position: 0, ease: 'back.out(2)' },
        ({ scale }) => ({ transform: `scale(${scale})` })
    )
}

function countIncome(
    motion: TableMotion,
    context: AnimationContext,
    change: FigureChange,
    position: number
) {
    countAt(motion, context, incomeKey(change.playerId), { ...change, position })
}

function countLoans(
    motion: TableMotion,
    context: AnimationContext,
    change: FigureChange,
    position: number
) {
    countAt(motion, context, loansKey(change.playerId), { ...change, position })
}

// The locomotives that move slide to their new places; one whose player is out leaves.
function planLocomotives(motion: TableMotion, { from, to }: Step, moves: Moves) {
    if (!from) return
    const { slides, leaving } = locomotiveChanges(from, to)
    moves.push((context) => {
        for (const { playerId, by } of slides) {
            slide(motion, context, locomotiveKey(playerId), by, {
                duration: LOCOMOTIVE.slide,
                position: 0
            })
        }
        for (const playerId of leaving) {
            const key = locomotiveKey(playerId)
            const { x, y } = motion.offset(key)
            tweenElements(
                motion,
                context,
                motion.all(key),
                { lift: 0, opacity: 1 },
                { lift: LOCOMOTIVE.lift, opacity: 0 },
                { duration: LOCOMOTIVE.leave, position: 0, ease: 'power1.in' },
                ({ lift, opacity }) => ({
                    transform: `translate(${x}px, ${y - lift}px)`,
                    opacity: String(opacity)
                })
            )
        }
    })
}

// The build limit marker steps to its new box.
function planBuildLimit(motion: TableMotion, { from, to }: Step, moves: Moves) {
    if (!from) return
    const limit = buildLimitStep(from, to)
    if (!limit) return
    const by = { x: (limit.to - limit.from) * (PANEL.limitBox + PANEL.limitGap), y: 0 }
    moves.push((context) =>
        slide(motion, context, LIMIT_KEY, by, { duration: LIMIT.step, position: 0 })
    )
}

// A bought card turns edge-on and back, its owner's chip showing from the turn; a card turned
// face down greys, once any cube that turned it has landed.
function planCards(motion: TableMotion, { from, to }: Step, landed: number, moves: Moves) {
    if (!from) return
    const { bought, turned } = cardChanges(from, to)
    moves.push((context) => {
        for (const cardId of bought) {
            const elements = motion.all(cardKey(cardId))
            const turn = { scale: 1 }
            const write = () => {
                for (const element of elements) {
                    motion.write(element, 'transform', `scaleX(${turn.scale})`)
                }
            }
            if (elements.length === 0) continue
            context.actionTimeline
                .to(turn, { scale: 0, duration: CARD.half, ease: 'power1.in', onUpdate: write }, 0)
                .call(() => motion.showCards(to.cards), [], CARD.half)
                .to(
                    turn,
                    { scale: 1, duration: CARD.half, ease: 'power1.out', onUpdate: write },
                    CARD.half
                )
        }
        for (const cardId of turned) {
            tweenElements(
                motion,
                context,
                motion.all(cardKey(cardId)),
                { share: 0 },
                { share: 1 },
                { duration: CARD.grey, position: landed },
                ({ share }) => ({
                    'background-color': between('--br-panel', '--br-disabled-fill', share),
                    color: between('--br-ink', '--br-muted', share)
                })
            )
        }
    })
}

// A player who is out: their card greys (their locomotive leaves with the locomotives).
function planPlayersOut(motion: TableMotion, { from, to }: Step, moves: Moves) {
    if (!from) return
    const out = playersOut(from, to)
    moves.push((context) => {
        for (const playerId of out) {
            tweenElements(
                motion,
                context,
                motion.all(playerKey(playerId)),
                { share: 0 },
                { share: 1 },
                { duration: OUT.grey, position: 0 },
                ({ share }) => ({
                    'background-color': between('--br-panel', '--br-disabled-fill', share),
                    'border-left-color': between('--seat', '--br-disabled-line', share),
                    color: between('--br-ink', '--br-muted', share)
                })
            )
        }
    })
}

// The Orient Express: the route's railways light in order; then each railway's gain rises from
// it to its owner's income, where both are on screen, and the income counts up as it lands.
function planRoute(
    motion: TableMotion,
    { from, to, action }: Step,
    flyers: Flyer[],
    moves: Moves,
    counted: Set<string>
) {
    if (!from) return undefined
    const route = routeOf(to, action)
    if (!route) return undefined
    const lit = (route.railways.length - 1) * ROUTE.gap + ROUTE.light
    const running = new Map<string, number>()
    route.gains.forEach((gain, index) => {
        const railway = route.railways[gain.railway]
        const last = railway?.hexIds.at(-1)
        const start = last ? onScreen(motion, hexCenter(last)) : undefined
        const end = motion.centre(incomeKey(gain.playerId))
        const income = running.get(gain.playerId) ?? from.getPlayerState(gain.playerId).income
        running.set(gain.playerId, income + gain.amount)
        counted.add(gain.playerId)
        const key = `gain:${gain.railway}`
        const rises = lit + index * FLIGHT.stagger
        if (start) flyers.push({ key, text: `+$${gain.amount}`, at: start })
        moves.push((context) => {
            const lands = start ? flyFigure(motion, context, { key, start, end, rises }) : rises
            countAt(motion, context, incomeKey(gain.playerId), {
                from: income,
                to: income + gain.amount,
                position: lands
            })
        })
    })
    moves.push((context) => {
        route.railways.forEach((_, index) => {
            tweenElements(
                motion,
                context,
                motion.all(routeLightKey(index)),
                { opacity: 0 },
                { opacity: 1 },
                { duration: ROUTE.light, position: index * ROUTE.gap },
                ({ opacity }) => ({ opacity: String(opacity) })
            )
        })
    })
    return route.railways
}

function onScreen(motion: TableMotion, point: Point): Spot | undefined {
    const spot = motion.boardSpot(point, BOARD_WIDTH)
    return spot && motion.onScreen(spot) ? spot : undefined
}

type Pose = { x: number; y: number; scale: number; opacity: number }

/**
 * A figure rises where it is paid and flies to the owner's income, or fades where it rose when the
 * income is not on screen; returns when it lands.
 */
function flyFigure(
    motion: TableMotion,
    context: AnimationContext,
    { key, start, end, rises }: { key: string; start: Spot; end: Spot | undefined; rises: number }
): number {
    const element = motion.all(key)
    const pose: Pose = { x: start.x, y: start.y, scale: 1, opacity: 0 }
    const write = () => {
        for (const each of element) {
            motion.write(
                each,
                'transform',
                `translate(${pose.x}px, ${pose.y}px) translate(-50%, -50%) scale(${pose.scale})`
            )
            motion.write(each, 'opacity', String(pose.opacity))
        }
    }
    write()
    const timeline = context.actionTimeline
    timeline.to(
        pose,
        {
            opacity: 1,
            y: start.y - FLIGHT.lift,
            duration: FLIGHT.rise,
            ease: 'power1.out',
            onUpdate: write
        },
        rises
    )
    if (!end) {
        const lands = rises + FLIGHT.rise
        timeline.to(pose, { opacity: 0, duration: FLIGHT.fade * 2, onUpdate: write }, lands)
        return lands
    }
    const lands = rises + FLIGHT.rise + FLIGHT.fly
    timeline
        .to(
            pose,
            {
                x: end.x,
                y: end.y,
                scale: 0.8,
                duration: FLIGHT.fly,
                ease: 'power2.in',
                onUpdate: write
            },
            rises + FLIGHT.rise
        )
        .to(pose, { opacity: 0, duration: FLIGHT.fade, onUpdate: write }, lands)
    return lands
}

/** The interest due at so many loans, for a loans figure counted ahead of the state. */
export function interestAt(loans: number): number {
    return RULE_TABLES.interestByLoans[loans] ?? 0
}
