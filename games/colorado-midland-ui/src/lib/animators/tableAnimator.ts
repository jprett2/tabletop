import { tick } from 'svelte'
import type { AnimationContext, GameStateChangeListener } from '@tabletop/frontend-components'
import { BOARD_WIDTH, hexCenter } from '$lib/utils/boardGeometry.js'
import { districtName } from '$lib/utils/style.js'
import {
    ACTION_ROW_KEY,
    BOARD_FRAME_KEY,
    claimChoiceKey,
    cubeKey,
    locomotiveKey,
    mineRowKey,
    mineScoreKey,
    railroadCardKey,
    seatNameKey,
    statusSeatKey,
    vpKey,
    type Flyer,
    type MotionTarget,
    type Spot,
    type State,
    type Step,
    type TableMotion
} from './motion.svelte.js'
import {
    bigBonusOf,
    closingOf,
    countSteps,
    cubeChanges,
    locomotiveOf,
    placedClaimOf,
    scoringOf,
    takeoverOf,
    vpChanges,
    type CubePlace
} from './plan.js'

// Contract, Animation plan. Seconds, from the start of the step's action timeline; distances in
// pixels on the motion layer, or map units for a cube.

/** A step without an action (Undo, history stepped through as states) stays within 200 ms. */
export const QUICK = { pop: 0.15 }
/** A placed or start cube drops into its hex from above and settles. */
export const DROP = { height: 26, fall: 0.3, settle: 0.1 }
/** A figure rises where it is paid, flies to the seat's VP and fades as the VP counts up. */
export const FLIGHT = { rise: 0.18, lift: 22, fly: 0.45, fade: 0.12, stagger: 0.12 }
/** Each scoring row pulses in turn, top to bottom, sending its "+n". */
export const SCORING = { gap: 0.3, pulse: 0.24, swell: 1.04 }
/** Closed rows fade; the rows below slide up into the room. */
export const CLOSING = { fade: 0.3, slideAt: 0.15, slide: 0.36 }
/** A placed claim slides from the action row to its position. */
export const REFILL = { slide: 0.45 }
/** The Locomotive moves to the next First Player; the turn order's chips slide with it. */
export const LOCOMOTIVE = { move: 0.55, beside: 14 }
/** A group taken over folds into the large railroad's card, which nods as it arrives. */
export const TAKEOVER = { fold: 0.45, shrink: 0.4, nod: 0.2, swell: 1.05 }
/** A VP figure counts up to its new total. */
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
        ease = 'power2.inOut',
        yoyo = false
    }: { duration: number; position: number; ease?: string; yoyo?: boolean },
    styles: (values: V) => Record<string, string>
) {
    if (!element) return
    const write = () => {
        for (const [property, value] of Object.entries(styles(values))) {
            motion.write(element, property, value)
        }
    }
    write()
    // A yoyo goes to the target and back again in twice the time.
    const there = yoyo ? { yoyo: true, repeat: 1 } : {}
    animationContext.actionTimeline.to(
        values,
        { ...target, ...there, duration, ease, onUpdate: write },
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

/** A figure flies from where it is paid to the seat's VP; returns when it lands. */
function flyFigure(
    motion: TableMotion,
    animationContext: AnimationContext,
    { key, start, end, rises }: { key: string; start: Spot; end: Spot; rises: number }
): number {
    const lands = rises + FLIGHT.rise + FLIGHT.fly
    new FlyerTween(motion, animationContext, key, pose(start, 1, 0))
        .to({ opacity: 1, y: start.y - FLIGHT.lift }, FLIGHT.rise, rises, 'power1.out')
        .to({ x: end.x, y: end.y, scale: 0.8 }, FLIGHT.fly, rises + FLIGHT.rise, 'power2.in')
        .to({ opacity: 0 }, FLIGHT.fade, lands)
    return lands
}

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
            motion.showTrack(to.track)
            await tick()
            if (motion.interrupted) return
            for (const cube of cubes.arriving) {
                if (mode === 'cinematic') dropCube(motion, animationContext, cube)
                else popCube(motion, animationContext, cube)
            }
        }
        if (mode !== 'cinematic') return

        const flyers: Flyer[] = []
        const moves: ((context: AnimationContext) => void)[] = []
        const counted = new Set<string>()
        const landingAt = cubes.arriving.length > 0 ? DROP.fall + DROP.settle : 0

        planBigBonus(motion, step, landingAt, flyers, moves, counted)
        planScoring(motion, step, flyers, moves, counted)
        planClosing(motion, step, moves)
        planPlacedClaim(motion, step, flyers, moves)
        planLocomotive(motion, step, flyers, moves)
        planTakeover(motion, step, moves)

        // Any other change of VP counts up where it shows.
        for (const change of vpChanges(from, to)) {
            if (counted.has(change.playerId)) continue
            moves.push((context) =>
                countAt(motion, context, vpKey(change.playerId), {
                    from: change.from,
                    to: change.to,
                    position: 0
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

type Moves = ((context: AnimationContext) => void)[]

// A Big Bonus: a "+1" rises from the district to each payee's VP, once the cube has landed.
function planBigBonus(
    motion: TableMotion,
    { from, action }: Step,
    landingAt: number,
    flyers: Flyer[],
    moves: Moves,
    counted: Set<string>
) {
    const bonus = bigBonusOf(action)
    if (!bonus || !from) return
    const spot = motion.boardSpot(hexCenter(bonus.hexId), BOARD_WIDTH)
    const start = spot && motion.within(BOARD_FRAME_KEY, spot) ? spot : undefined
    bonus.playerIds.forEach((playerId, index) => {
        const key = `bonus:${playerId}`
        const end = motion.centre(vpKey(playerId))
        const rises = landingAt + index * FLIGHT.stagger
        const vp = from.getPlayerState(playerId).vp
        counted.add(playerId)
        if (start && end) {
            flyers.push({ key, kind: 'figure', text: '+1', at: start })
        }
        moves.push((context) => {
            const lands =
                start && end ? flyFigure(motion, context, { key, start, end, rises }) : rises
            countAt(motion, context, vpKey(playerId), { from: vp, to: vp + 1, position: lands })
        })
    })
}

// A round's scoring: each scoring row pulses in turn and its "+n" flies to the owner's VP.
function planScoring(
    motion: TableMotion,
    { from, action }: Step,
    flyers: Flyer[],
    moves: Moves,
    counted: Set<string>
) {
    if (!from) return
    const running = new Map<string, number>()
    scoringOf(action).forEach((score, index) => {
        const key = `score:${score.position}`
        const at = index * SCORING.gap
        const start = motion.centre(mineScoreKey(score.position))
        const end = motion.centre(vpKey(score.playerId))
        const vp = running.get(score.playerId) ?? from.getPlayerState(score.playerId).vp
        running.set(score.playerId, vp + score.vp)
        counted.add(score.playerId)
        if (start && end) {
            flyers.push({ key, kind: 'figure', text: `+${score.vp}`, at: start })
        }
        moves.push((context) => {
            tweenElement(
                motion,
                context,
                motion.element(mineRowKey(score.position)),
                { scale: 1 },
                { scale: SCORING.swell },
                { duration: SCORING.pulse / 2, position: at, ease: 'power1.inOut', yoyo: true },
                ({ scale }) => ({ transform: `scale(${scale})` })
            )
            const lands =
                start && end ? flyFigure(motion, context, { key, start, end, rises: at }) : at
            countAt(motion, context, vpKey(score.playerId), {
                from: vp,
                to: vp + score.vp,
                position: lands
            })
        })
    })
}

// A round's closing: closed rows fade and the rows below slide up into the room.
function planClosing(motion: TableMotion, { from, action }: Step, moves: Moves) {
    if (!from) return
    const { closed, moves: slides } = closingOf(from, action)
    if (closed.length === 0) return
    moves.push((context) => {
        for (const position of closed) {
            tweenElement(
                motion,
                context,
                motion.element(mineRowKey(position)),
                { opacity: 1 },
                { opacity: 0 },
                { duration: CLOSING.fade, position: 0 },
                ({ opacity }) => ({ opacity: String(opacity) })
            )
        }
        for (const slide of slides) {
            const here = motion.box(mineRowKey(slide.from))
            const there = motion.box(mineRowKey(slide.to))
            if (!here || !there) continue
            tweenElement(
                motion,
                context,
                motion.element(mineRowKey(slide.from)),
                { y: 0 },
                { y: there.top - here.top },
                { duration: CLOSING.slide, position: CLOSING.slideAt },
                ({ y }) => ({ transform: `translate(0px, ${y}px)` })
            )
        }
    })
}

// A placed claim slides from the action row (the button pressed, or the row itself for anyone
// watching) into its position on the Mine Track.
function planPlacedClaim(motion: TableMotion, { action }: Step, flyers: Flyer[], moves: Moves) {
    const placed = placedClaimOf(action)
    if (!placed) return
    const start = motion.centre(claimChoiceKey(placed.districtId)) ?? motion.centre(ACTION_ROW_KEY)
    const end = motion.centre(mineRowKey(placed.position))
    if (!start || !end) return
    const key = `claim:${placed.position}`
    flyers.push({
        key,
        kind: 'claim',
        playerId: placed.playerId,
        text: districtName(placed.districtId),
        at: start
    })
    moves.push((context) => {
        new FlyerTween(motion, context, key, pose(start)).to(
            { x: end.x, y: end.y },
            REFILL.slide,
            0
        )
    })
}

// The Locomotive moves from the First Player's card to the next First Player's, and the turn
// order's chips slide to their new places behind the status block's Locomotive.
function planLocomotive(
    motion: TableMotion,
    { from, to, action }: Step,
    flyers: Flyer[],
    moves: Moves
) {
    if (!from) return
    const pass = locomotiveOf(from, to, action)
    if (!pass) return
    const before = from.turnManager.turnOrder
    const source = motion.element(locomotiveKey(pass.fromPlayerId))
    const start = motion.centre(locomotiveKey(pass.fromPlayerId))
    const name = motion.box(seatNameKey(pass.toPlayerId))
    const end = name
        ? { x: name.left + name.width + LOCOMOTIVE.beside, y: name.top + name.height / 2 }
        : undefined
    const key = 'locomotive'
    if (start && end) flyers.push({ key, kind: 'locomotive', at: start })
    moves.push((context) => {
        if (start && end) {
            motion.write(source, 'opacity', '0')
            new FlyerTween(motion, context, key, pose(start)).to(
                { x: end.x, y: end.y },
                LOCOMOTIVE.move,
                0
            )
        }
        for (const seat of pass.seats) {
            const destination = before[seat.to]
            if (seat.to === seat.from || seat.to < 0 || destination === undefined) continue
            const here = motion.box(statusSeatKey(seat.playerId))
            const there = motion.box(statusSeatKey(destination))
            if (!here || !there) continue
            tweenElement(
                motion,
                context,
                motion.element(statusSeatKey(seat.playerId)),
                { x: 0 },
                { x: there.left - here.left },
                { duration: LOCOMOTIVE.move, position: 0 },
                ({ x }) => ({ transform: `translate(${x}px, 0px)` })
            )
        }
    })
}

// A takeover: the group's card folds into the card of the railroad that took it.
function planTakeover(motion: TableMotion, { action }: Step, moves: Moves) {
    const takeover = takeoverOf(action)
    if (!takeover) return
    const group = motion.box(railroadCardKey(takeover.groupId))
    const taker = motion.box(railroadCardKey(takeover.railroadId))
    if (!group || !taker) return
    const dx = taker.left + taker.width / 2 - (group.left + group.width / 2)
    const dy = taker.top + taker.height / 2 - (group.top + group.height / 2)
    moves.push((context) => {
        tweenElement(
            motion,
            context,
            motion.element(railroadCardKey(takeover.groupId)),
            { t: 0 },
            { t: 1 },
            { duration: TAKEOVER.fold, position: 0, ease: 'power2.in' },
            ({ t }) => ({
                transform: `translate(${dx * t}px, ${dy * t}px) scale(${1 - (1 - TAKEOVER.shrink) * t})`,
                opacity: String(1 - t)
            })
        )
        tweenElement(
            motion,
            context,
            motion.element(railroadCardKey(takeover.railroadId)),
            { scale: 1 },
            { scale: TAKEOVER.swell },
            {
                duration: TAKEOVER.nod / 2,
                position: TAKEOVER.fold,
                ease: 'power1.inOut',
                yoyo: true
            },
            ({ scale }) => ({ transform: `scale(${scale})` })
        )
    })
}
