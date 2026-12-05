import { tick } from 'svelte'
import type { AnimationContext, GameStateChangeListener } from '@tabletop/frontend-components'
import { cubesLeft } from '@tabletop/gulf-mobile-ohio'
import { boardGeometry } from '$lib/utils/boardGeometry.js'
import {
    BOARD_FRAME_KEY,
    CERTIFICATE_KEY,
    auctionSeatKey,
    bidKey,
    bidderCircleKey,
    cardBandKey,
    cashKey,
    cubeKey,
    cubesLeftKey,
    cubesRowKey,
    dividendKey,
    endSlotKey,
    endTileKey,
    outKey,
    playerCardKey,
    railroadCardKey,
    saleSpaceKey,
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
    bidOf,
    cashChanges,
    charterFlipsOf,
    colourChosenOf,
    countSteps,
    cubeChanges,
    dividendsOf,
    droppedOf,
    endOf,
    placedCubeOf,
    rankSlides,
    saleMarkerOf,
    vpChanges,
    wonShareOf,
    type CubePlace
} from './plan.js'

// Contract, Animation plan. Seconds, from the start of the step's action timeline; distances in
// pixels on the motion layer, or map units for a cube.

/** A step without an action (Undo, history stepped through as states) stays within 200 ms. */
export const QUICK = { pop: 0.15 }
/** A placed cube drops into its hex from above. */
export const DROP = { height: 26, fall: 0.3 }
/** A figure rises where it is paid, flies to its figure and fades as the figure counts. */
export const FLIGHT = { rise: 0.18, lift: 22, fly: 0.45, fade: 0.12, stagger: 0.12 }
/** A chosen colour's cube drops from Cubes left onto the railroad's card. */
export const COLOUR = { fly: 0.45 }
/** A bid: the gold ring moves on to the next bidder; a seat going out dips as it greys. */
export const BID = { ring: 0.3, dip: 0.12, shrink: 0.88 }
/** A won share's certificate slides to its winner, shrinking as it goes. */
export const AWARD = { slide: 0.5, scale: 0.35, tilt: -2 }
/** A railroad made available nods as its card turns plain. */
export const AVAILABLE = { nod: 0.2, swell: 1.05 }
/** A Charter turns over, "$5" to "$3", half a turn each way. */
export const FLIP = { half: 0.15 }
/** The sale marker steps from one space to the next. */
export const MARKER = { step: 0.35 }
/** At the end, the ranks wait a moment in turn order, then slide into their places. */
export const RANKS = { wait: 0.25, slide: 0.5 }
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

/** Calls `show` at `position` on the step's timeline. */
function at(animationContext: AnimationContext, position: number, show: () => void) {
    animationContext.actionTimeline.call(show, [], position)
}

/** A figure rises where it is paid and flies to its figure; returns when it lands. */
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

/** Where a seat's figure shows: its own figure on screen, else its chip in the status block. */
function seatSpot(motion: TableMotion, figureKey: string, playerId: string): Spot | undefined {
    return motion.centre(figureKey) ?? motion.centre(statusSeatKey(playerId))
}

type Move = (context: AnimationContext) => void

/** What a step's plans gather: flyers to draw first, moves to add, figures already counted. */
type Plan = { flyers: Flyer[]; moves: Move[]; counted: Set<string> }

/**
 * Contract, Animation plan: every change on the approved plan, through the platform's
 * state-change animator, from the step's states and the action's own record. With reduced
 * motion, with no table drawn and once a newer state has ended the motion every change is
 * instant; without an action (Undo, history stepped through as states) only a cube pops in,
 * within 200 ms.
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

        const end = endOf(step.action)
        if (end) {
            motion.showEnd(end)
            await tick()
            if (motion.interrupted) return
        }

        const plan: Plan = { flyers: [], moves: [], counted: new Set() }
        planPlacedCube(motion, step, cubes.arriving.length > 0 ? DROP.fall : 0, plan)
        planColour(motion, step, plan)
        planBid(motion, step, plan)
        planDropOut(motion, step, plan)
        planWonShare(motion, step, plan)
        planCharterFlips(motion, step, plan)
        planDividends(motion, step, plan)
        planSaleMarker(motion, step, plan)
        if (end) planRanks(motion, step, plan)

        // Any other change of VP or cash counts where it shows.
        const figures = [
            ...vpChanges(from, to).map((change) => ({ ...change, key: vpKey(change.playerId) })),
            ...cashChanges(from, to).map((change) => ({ ...change, key: cashKey(change.playerId) }))
        ]
        for (const change of figures) {
            if (plan.counted.has(change.key)) continue
            plan.moves.push((context) =>
                countAt(motion, context, change.key, { ...change, position: 0 })
            )
        }

        if (plan.flyers.length > 0) {
            motion.show(plan.flyers)
            await tick()
            if (motion.interrupted) return
        }
        for (const move of plan.moves) move(animationContext)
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

function nod(motion: TableMotion, context: AnimationContext, key: string, position: number) {
    tweenElement(
        motion,
        context,
        motion.element(key),
        { scale: 1 },
        { scale: AVAILABLE.swell },
        { duration: AVAILABLE.nod / 2, position, ease: 'power1.inOut', yoyo: true },
        ({ scale }) => ({ transform: `scale(${scale})` })
    )
}

// A placed cube: once it lands its "+n" rises from the hex to the placer's VP, and each railroad
// it made available turns its card plain and its pills white, the card nodding.
function planPlacedCube(
    motion: TableMotion,
    { from, to, action }: Step,
    landing: number,
    plan: Plan
) {
    const placed = placedCubeOf(action)
    if (!placed || !from) return
    const geometry = boardGeometry(to.board)
    const spot = motion.boardSpot(geometry.center(placed.hexId), geometry.width)
    const start = spot && motion.within(BOARD_FRAME_KEY, spot) ? spot : undefined
    const end = seatSpot(motion, vpKey(placed.playerId), placed.playerId)
    const key = `placed:${placed.hexId}`
    const vp = from.getPlayerState(placed.playerId).vp
    if (placed.vp > 0) {
        plan.counted.add(vpKey(placed.playerId))
        if (start && end)
            plan.flyers.push({ key, kind: 'figure', text: `+${placed.vp}`, at: start })
    }
    plan.moves.push((context) => {
        if (placed.vp > 0) {
            const lands =
                start && end
                    ? flyFigure(motion, context, { key, start, end, rises: landing })
                    : landing
            countAt(motion, context, vpKey(placed.playerId), {
                from: vp,
                to: vp + placed.vp,
                position: lands
            })
        }
        if (placed.madeAvailable.length > 0) {
            at(context, landing, () => motion.showRailroads(to.railroads))
            for (const railroadId of placed.madeAvailable) {
                nod(motion, context, railroadCardKey(railroadId), landing)
            }
        }
    })
}

// A charter's colour: one cube of it drops from its Cubes left row onto the card's band, which
// turns the colour as it lands; the row counts down as the cube leaves.
function planColour(motion: TableMotion, { from, to, action }: Step, plan: Plan) {
    if (!from) return
    const chosen = colourChosenOf(from, to, action)
    if (!chosen) return
    const start = motion.centre(cubesRowKey(chosen.colour))
    const end = motion.centre(cardBandKey(chosen.railroadId))
    const key = `colour:${chosen.railroadId}`
    const flies = start !== undefined && end !== undefined
    if (start && end) plan.flyers.push({ key, kind: 'cube', colour: chosen.colour, at: start })
    plan.moves.push((context) => {
        countAt(motion, context, cubesLeftKey(chosen.colour), {
            from: cubesLeft(from, chosen.colour),
            to: cubesLeft(to, chosen.colour),
            position: 0
        })
        if (start && end) {
            new FlyerTween(motion, context, key, pose(start))
                .to({ x: end.x, y: end.y }, COLOUR.fly, 0, 'power2.in')
                .to({ opacity: 0 }, FLIGHT.fade, COLOUR.fly)
        }
        at(context, flies ? COLOUR.fly : 0, () => motion.showRailroads(to.railroads))
    })
}

// The gold ring slides from one bidder's circle to the next's, the old ring hidden as it goes.
function moveRing(
    motion: TableMotion,
    plan: Plan,
    fromPlayerId: string,
    toPlayerId: string | undefined
) {
    if (toPlayerId === undefined) return
    const here = motion.box(bidderCircleKey(fromPlayerId))
    const there = motion.centre(bidderCircleKey(toPlayerId))
    if (!here || !there) return
    const start = { x: here.left + here.width / 2, y: here.top + here.height / 2 }
    const key = 'ring'
    plan.flyers.push({ key, kind: 'ring', at: start, size: here.width })
    plan.moves.push((context) => {
        motion.write(motion.element(bidderCircleKey(fromPlayerId)), 'box-shadow', 'none')
        new FlyerTween(motion, context, key, pose(start)).to(
            { x: there.x, y: there.y },
            BID.ring,
            0
        )
    })
}

// A seat going out greys as it dips.
function greySeat(motion: TableMotion, plan: Plan, playerId: string) {
    plan.moves.push((context) => {
        tweenElement(
            motion,
            context,
            motion.element(auctionSeatKey(playerId)),
            { scale: 1 },
            { scale: BID.shrink },
            { duration: BID.dip / 2, position: 0, ease: 'power1.inOut', yoyo: true },
            ({ scale }) => ({ transform: `scale(${scale})` })
        )
        at(context, BID.dip / 2, () => motion.flag(outKey(playerId)))
    })
}

// A bid: the token's figure counts up to it, the ring moves on, and any seat it put out greys.
function planBid(motion: TableMotion, { from, to, action }: Step, plan: Plan) {
    if (!from) return
    const bid = bidOf(from, to, action)
    if (!bid) return
    plan.moves.push((context) =>
        countAt(motion, context, bidKey(bid.playerId), {
            from: bid.from,
            to: bid.amount,
            position: 0
        })
    )
    moveRing(motion, plan, bid.playerId, bid.nextBidderId)
    for (const playerId of bid.out) greySeat(motion, plan, playerId)
}

function planDropOut(motion: TableMotion, { to, action }: Step, plan: Plan) {
    const dropped = droppedOf(to, action)
    if (!dropped) return
    greySeat(motion, plan, dropped.playerId)
    moveRing(motion, plan, dropped.playerId, dropped.nextBidderId)
}

// A won share: the certificate slides to the winner's card on the Players tab (or their chip in
// the status block), shrinking; the share's holder shows on the railroad's card as it lands, and
// the winner's cash counts down by the price.
function planWonShare(motion: TableMotion, { from, to, action }: Step, plan: Plan) {
    const won = wonShareOf(action)
    if (!won || !from) return
    const here = motion.box(CERTIFICATE_KEY)
    const there = seatSpot(motion, playerCardKey(won.playerId), won.playerId)
    const slides = here !== undefined && there !== undefined
    const lands = slides ? AWARD.slide : 0
    const cash = from.getPlayerState(won.playerId).cash
    plan.counted.add(cashKey(won.playerId))
    plan.moves.push((context) => {
        if (here && there) {
            const dx = there.x - (here.left + here.width / 2)
            const dy = there.y - (here.top + here.height / 2)
            tweenElement(
                motion,
                context,
                motion.element(CERTIFICATE_KEY),
                { t: 0 },
                { t: 1 },
                { duration: AWARD.slide, position: 0, ease: 'power2.in' },
                ({ t }) => ({
                    transform: `translate(${dx * t}px, ${dy * t}px) rotate(${AWARD.tilt}deg) scale(${1 - (1 - AWARD.scale) * t})`,
                    opacity: String(t < 0.85 ? 1 : (1 - t) / 0.15)
                })
            )
        }
        at(context, lands, () => motion.showShares(to.shares))
        countAt(motion, context, cashKey(won.playerId), {
            from: cash,
            to: cash - won.price,
            position: lands
        })
    })
}

// A Charter turns over: its "$5" folds flat, comes back as "$3".
function planCharterFlips(motion: TableMotion, { from, to }: Step, plan: Plan) {
    if (!from) return
    const flips = charterFlipsOf(from, to)
    if (flips.length === 0) return
    plan.moves.push((context) => {
        for (const railroadId of flips) {
            tweenElement(
                motion,
                context,
                motion.element(dividendKey(railroadId)),
                { t: 0 },
                { t: 1 },
                { duration: 2 * FLIP.half, position: 0, ease: 'none' },
                ({ t }) => ({ transform: `scaleY(${Math.abs(1 - 2 * t)})` })
            )
        }
        at(context, FLIP.half, () => motion.showShares(to.shares))
    })
}

// Dividends: a "+$n" rises from the sale marker's space to each paid seat's cash, one after
// another, the cash counting up as it lands.
function planDividends(motion: TableMotion, { from, action }: Step, plan: Plan) {
    if (!from) return
    const start = motion.centre(saleSpaceKey(from.saleMarker))
    dividendsOf(from, action).forEach((payout, index) => {
        const key = `dividend:${payout.playerId}`
        const end = seatSpot(motion, cashKey(payout.playerId), payout.playerId)
        const rises = index * FLIGHT.stagger
        const cash = from.getPlayerState(payout.playerId).cash
        plan.counted.add(cashKey(payout.playerId))
        if (start && end) {
            plan.flyers.push({ key, kind: 'figure', text: `+$${payout.amount}`, at: start })
        }
        plan.moves.push((context) => {
            const lands =
                start && end ? flyFigure(motion, context, { key, start, end, rises }) : rises
            countAt(motion, context, cashKey(payout.playerId), {
                from: cash,
                to: cash + payout.amount,
                position: lands
            })
        })
    })
}

// The sale marker steps on to its next space; once dividends are paid it goes back to Start,
// after their figures have risen.
function planSaleMarker(motion: TableMotion, { from, to, action }: Step, plan: Plan) {
    if (!from) return
    const move = saleMarkerOf(from, to)
    if (!move) return
    const start = motion.centre(saleSpaceKey(move.from))
    const end = motion.centre(saleSpaceKey(move.to))
    const leaves = dividendsOf(from, action).length > 0 ? FLIGHT.rise : 0
    const key = 'sale-marker'
    if (start && end) plan.flyers.push({ key, kind: 'marker', at: start })
    plan.moves.push((context) => {
        if (start && end) {
            at(context, leaves, () => motion.showSaleMarker(-1))
            new FlyerTween(motion, context, key, pose(start, 1, 0))
                .to({ opacity: 1 }, 0.01, leaves)
                .to({ x: end.x, y: end.y }, MARKER.step, leaves)
                .to({ opacity: 0 }, 0.01, leaves + MARKER.step)
        }
        at(context, start && end ? leaves + MARKER.step : 0, () => motion.showSaleMarker(move.to))
    })
}

// The end: the end panel shows its tiles in turn order a moment, then each slides to its rank.
function planRanks(motion: TableMotion, { action }: Step, plan: Plan) {
    const end = motion.endAhead
    if (!end) return
    // Every place is measured before any tile moves, as each tile is also its own place.
    const slides = rankSlides(end, action).flatMap((slide) => {
        if (slide.fromSlot === slide.toSlot || slide.fromSlot < 0) return []
        const here = motion.box(endSlotKey(slide.toSlot))
        const there = motion.box(endSlotKey(slide.fromSlot))
        const element = motion.element(endTileKey(slide.playerId))
        if (!here || !there || !element) return []
        return [{ element, x: there.left - here.left, y: there.top - here.top }]
    })
    plan.moves.push((context) => {
        for (const slide of slides) {
            tweenElement(
                motion,
                context,
                slide.element,
                { x: slide.x, y: slide.y },
                { x: 0, y: 0 },
                { duration: RANKS.slide, position: RANKS.wait },
                ({ x, y }) => ({ transform: `translate(${x}px, ${y}px)` })
            )
        }
    })
}
