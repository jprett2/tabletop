import { tick } from 'svelte'
import type { AnimationContext, GameStateChangeListener } from '@tabletop/frontend-components'
import { isEndGame } from '@tabletop/southern-pacific'
import { BOARD, CUBE_SIZE, linkMidpoint } from '$lib/utils/boardLayout.js'
import { rankingOf } from '$lib/utils/ranking.js'
import {
    BOARD_FRAME_KEY,
    BOARD_KEY,
    CERTIFICATE_KEY,
    bullCardKey,
    cashKey,
    cityDiscKey,
    endCashKey,
    incomeKey,
    linkBoxKey,
    playerCardKey,
    presidentKey,
    railroadCardKey,
    statusSeatKey,
    tokenChipKey,
    tokenKey,
    type Flyer,
    type MotionTarget,
    type Spot,
    type Step,
    type TableMotion
} from './motion.svelte.js'
import {
    bidOf,
    bullCardOf,
    countSteps,
    dividendsOf,
    incomeCounts,
    linkChanges,
    passOf,
    presidentChanges,
    shareWonOf,
    valueChanges
} from './plan.js'

// Contract, Animation plan. Seconds, from the start of the step's action timeline; distances in
// pixels on the motion layer, or map units for a cube.

/** A step without an action (Undo, history stepped through as states) stays within 200 ms. */
export const QUICK = { pop: 0.15 }
/** A built cube drops into its link box from above and settles. */
export const DROP = { height: 24, fall: 0.3, settle: 0.1 }
/** A city disc whose value changed turns edge-on to face once the cube has landed. */
export const FLIP = { turn: 0.24 }
/** A sold link: the seller's cube lifts away toward its card and fades, then the buyer's drops. */
export const SALE = { lift: 0.35, rise: 28 }
/** A figure counts to its new value. */
export const COUNT = { time: 0.4 }
/** A won share slides from the auction to its buyer, shrinking; a new President's chip swaps in. */
export const SHARE = { slide: 0.5, shrink: 0.4, out: 0.15, pop: 0.18 }
/** A bid pops on its token; a passed token's colour fades to the grey under it. */
export const BID = { pop: 0.24, swell: 1.25, fade: 0.3 }
/** A dividend rises from the railroad's card and flies to each holder's cash, which counts up. */
export const DIVIDEND = { rise: 0.18, lift: 18, fly: 0.45, fade: 0.12, stagger: 0.12 }
/** The Bull Market card slides to its new holder. */
export const CARD = { slide: 0.55 }
/** At the end each seat's cash counts up from nothing, the last place first. */
export const END = { count: 0.6, stagger: 0.15 }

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
    {
        from,
        to,
        position,
        time = COUNT.time
    }: {
        from: number
        to: number
        position: number
        time?: number
    }
) {
    for (const step of countSteps(from, to)) {
        animationContext.actionTimeline.call(
            () => motion.tick(key, step.value),
            [],
            position + step.at * time
        )
    }
}

/** A point of the map, in its own units, on the motion layer, if the map is drawn. */
function mapSpot(motion: TableMotion, point: Spot): { at: Spot; scale: number } | undefined {
    const board = motion.box(BOARD_KEY)
    if (!board) return undefined
    const scale = board.width / BOARD.width
    return {
        at: {
            x: board.left + (point.x - BOARD.x) * scale,
            y: board.top + (point.y - BOARD.y) * scale
        },
        scale
    }
}

type Moves = ((context: AnimationContext) => void)[]

/**
 * Contract, Animation plan: every change on the approved plan, through the platform's state-change
 * animator, from the step's states and the action's own record. With reduced motion, with no table
 * drawn and once a newer state has ended the motion every change is instant; without an action
 * (Undo, history stepped through as states) only a cube arriving pops, within 200 ms.
 */
export function tableAnimator(motion: TableMotion): GameStateChangeListener<Step['to']> {
    return async (step: Step) => {
        const { from, to, action, animationContext } = step
        if (!from) return
        const mode = motion.begin(step)
        if (mode === 'still') return
        motion.follow(animationContext, step.kind)

        // What the step changes ahead of the state: the map, the auction's tokens, the end.
        const links = linkChanges(from, to)
        const values = valueChanges(from, to)
        const mapMoves =
            links.built.length + links.sold.length + links.taken.length + values.length > 0
        const sameAuction =
            from.auction !== undefined &&
            to.auction !== undefined &&
            from.auction.kind === to.auction.kind &&
            from.auction.railroadId === to.auction.railroadId
        const ending = mode === 'cinematic' && isEndGame(action) && to.result !== undefined
        if (ending) {
            for (const seat of rankingOf(to)) motion.tick(endCashKey(seat.playerId), 0)
        }
        if (mapMoves) motion.showMap(to)
        if (sameAuction) motion.showAuction(to)
        if (ending) motion.showEnd(to)
        if (mapMoves || sameAuction || ending) {
            await tick()
            if (motion.interrupted) return
        }

        if (mode === 'quick') {
            for (const built of links.built) popCube(motion, animationContext, built.linkId)
            for (const sold of links.sold) popCube(motion, animationContext, sold.linkId)
            return
        }

        const flyers: Flyer[] = []
        const moves: Moves = []
        // When the map's change has landed: a built cube, or a sold link's new cube.
        const landingAt =
            links.sold.length > 0
                ? SALE.lift + DROP.fall
                : links.built.length > 0
                  ? DROP.fall + DROP.settle
                  : 0

        for (const built of links.built) {
            moves.push((context) => dropCube(motion, context, built.linkId, 0))
        }
        planSales(motion, step, flyers, moves)
        for (const change of values) {
            moves.push((context) => {
                for (const disc of motion.drawings(cityDiscKey(change.cityId))) {
                    tweenElement(
                        motion,
                        context,
                        disc,
                        { turn: 0 },
                        { turn: 1 },
                        { duration: FLIP.turn, position: landingAt, ease: 'power1.out' },
                        ({ turn }) => ({ transform: `scale(${turn}, 1)` })
                    )
                }
            })
        }
        for (const change of incomeCounts(from, to)) {
            moves.push((context) =>
                countAt(motion, context, incomeKey(change.railroadId), {
                    from: change.from,
                    to: change.to,
                    position: landingAt
                })
            )
        }
        planShare(motion, step, flyers, moves)
        planBid(motion, step, flyers, moves)
        planDividends(motion, step, flyers, moves)
        planBullCard(motion, step, flyers, moves)
        if (ending) planEnd(motion, to, moves)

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
    linkId: string,
    position: number
) {
    for (const box of motion.drawings(linkBoxKey(linkId))) {
        tweenElement(
            motion,
            animationContext,
            box,
            { y: -DROP.height, opacity: 0 },
            { y: 0, opacity: 1 },
            { duration: DROP.fall, position, ease: 'bounce.out' },
            ({ y, opacity }) => ({ transform: `translate(0px, ${y}px)`, opacity: String(opacity) })
        )
    }
}

function popCube(motion: TableMotion, animationContext: AnimationContext, linkId: string) {
    for (const box of motion.drawings(linkBoxKey(linkId))) {
        tweenElement(
            motion,
            animationContext,
            box,
            { scale: 0 },
            { scale: 1 },
            { duration: QUICK.pop, position: 0, ease: 'back.out(2)' },
            ({ scale }) => ({ transform: `scale(${scale})` })
        )
    }
}

// A sold link: the seller's cube lifts off the link toward the seller's card, fading, and the
// buyer's cube then drops into the box.
function planSales(motion: TableMotion, { from, to }: Step, flyers: Flyer[], moves: Moves) {
    if (!from) return
    for (const sold of linkChanges(from, to).sold) {
        const spot = mapSpot(motion, linkMidpoint(sold.linkId))
        const start = spot && motion.within(BOARD_FRAME_KEY, spot.at) ? spot : undefined
        const key = `sold:${sold.linkId}`
        if (start) {
            const card = motion.centre(railroadCardKey(sold.sellerId))
            const end = card ?? { x: start.at.x, y: start.at.y - SALE.rise }
            flyers.push({
                key,
                kind: 'cube',
                railroadId: sold.sellerId,
                size: CUBE_SIZE * start.scale,
                at: start.at
            })
            moves.push((context) => {
                new FlyerTween(motion, context, key, pose(start.at))
                    .to({ x: end.x, y: end.y, scale: 0.7 }, SALE.lift, 0, 'power2.in')
                    .to({ opacity: 0 }, SALE.lift / 2, SALE.lift / 2)
            })
        }
        moves.push((context) => dropCube(motion, context, sold.linkId, SALE.lift))
    }
}

// A share won: its certificate slides from the auction row to the buyer's card in the Players tab
// or their chip in the status block, only where the certificate is drawn (not on a phone); a new
// President's chip then swaps into the railroad card's band.
function planShare(motion: TableMotion, { from, to, action }: Step, flyers: Flyer[], moves: Moves) {
    if (!from) return
    const won = shareWonOf(action)
    let slid = false
    if (won) {
        const start = motion.centre(CERTIFICATE_KEY)
        const end =
            motion.centre(playerCardKey(won.playerId)) ?? motion.centre(statusSeatKey(won.playerId))
        if (start && end) {
            slid = true
            const key = `share:${won.railroadId}`
            flyers.push({
                key,
                kind: 'share',
                railroadId: won.railroadId,
                president: won.president,
                at: start
            })
            moves.push((context) => {
                new FlyerTween(motion, context, key, pose(start))
                    .to({ x: end.x, y: end.y, scale: SHARE.shrink }, SHARE.slide, 0)
                    .to({ opacity: 0 }, SHARE.out, SHARE.slide)
            })
        }
    }
    const swapAt = slid ? SHARE.slide : 0
    for (const change of presidentChanges(from, to)) {
        const slot = motion.box(presidentKey(change.railroadId))
        if (!slot) continue
        const key = `new-president:${change.railroadId}`
        const size = Math.min(slot.height, 18)
        flyers.push({
            key,
            kind: 'chip',
            playerId: change.to,
            size,
            at: { x: slot.left + slot.width / 2, y: slot.top + slot.height / 2 }
        })
        moves.push((context) => {
            tweenElement(
                motion,
                context,
                motion.element(presidentKey(change.railroadId)),
                { scale: 1 },
                { scale: 0 },
                { duration: SHARE.out, position: swapAt, ease: 'power1.in' },
                ({ scale }) => ({ transform: `scale(${scale})` })
            )
            new FlyerTween(
                motion,
                context,
                key,
                pose({ x: slot.left + slot.width / 2, y: slot.top + slot.height / 2 }, 0, 1)
            ).to({ scale: 1 }, SHARE.pop, swapAt + SHARE.out, 'back.out(2)')
        })
    }
}

// A bid pops on its token, now showing the bid; a passed token's colour fades off the grey the
// token now shows.
function planBid(motion: TableMotion, { action }: Step, flyers: Flyer[], moves: Moves) {
    const bid = bidOf(action)
    if (bid) {
        moves.push((context) =>
            tweenElement(
                motion,
                context,
                motion.element(tokenKey(bid.playerId)),
                { scale: 1 },
                { scale: BID.swell },
                { duration: BID.pop / 2, position: 0, ease: 'power1.out', yoyo: true },
                ({ scale }) => ({ transform: `scale(${scale})` })
            )
        )
    }
    const passed = passOf(action)
    if (passed) {
        const chip = motion.box(tokenChipKey(passed))
        if (!chip) return
        const key = `passed:${passed}`
        const at = { x: chip.left + chip.width / 2, y: chip.top + chip.height / 2 }
        flyers.push({ key, kind: 'chip', playerId: passed, size: chip.width, at })
        moves.push((context) => {
            new FlyerTween(motion, context, key, pose(at)).to({ opacity: 0 }, BID.fade, 0)
        })
    }
}

// A dividend: an amount rises from the railroad's card and flies to each holder's cash, which
// counts up as it lands.
function planDividends(motion: TableMotion, { from, action }: Step, flyers: Flyer[], moves: Moves) {
    if (!from) return
    const paid = dividendsOf(action)
    if (!paid) return
    const start = motion.centre(railroadCardKey(paid.railroadId))
    paid.payouts.forEach((payout, index) => {
        const key = `dividend:${payout.playerId}`
        const end = motion.centre(cashKey(payout.playerId))
        const rises = index * DIVIDEND.stagger
        const cash = from.getPlayerState(payout.playerId).cash
        if (start && end) {
            flyers.push({ key, kind: 'figure', text: `+$${payout.amount}`, at: start })
        }
        moves.push((context) => {
            let lands = rises
            if (start && end) {
                lands = rises + DIVIDEND.rise + DIVIDEND.fly
                new FlyerTween(motion, context, key, pose(start, 1, 0))
                    .to(
                        { opacity: 1, y: start.y - DIVIDEND.lift },
                        DIVIDEND.rise,
                        rises,
                        'power1.out'
                    )
                    .to(
                        { x: end.x, y: end.y, scale: 0.8 },
                        DIVIDEND.fly,
                        rises + DIVIDEND.rise,
                        'power2.in'
                    )
                    .to({ opacity: 0 }, DIVIDEND.fade, lands)
            }
            countAt(motion, context, cashKey(payout.playerId), {
                from: cash,
                to: cash + payout.amount,
                position: lands
            })
        })
    })
}

// The Bull Market card slides from its former holder to its new one, or appears by the new one.
function planBullCard(motion: TableMotion, { action }: Step, flyers: Flyer[], moves: Moves) {
    const passing = bullCardOf(action)
    if (!passing) return
    const end =
        motion.centre(statusSeatKey(passing.holderId)) ??
        motion.centre(playerCardKey(passing.holderId))
    if (!end) return
    const former = passing.formerHolderId
    const start = former ? motion.centre(bullCardKey(former)) : undefined
    const key = 'bull-card'
    flyers.push({ key, kind: 'card', at: start ?? end })
    moves.push((context) => {
        if (start && former) {
            motion.write(motion.element(bullCardKey(former)), 'opacity', '0')
            new FlyerTween(motion, context, key, pose(start)).to(
                { x: end.x, y: end.y },
                CARD.slide,
                0
            )
        } else {
            new FlyerTween(motion, context, key, pose(end, 0)).to(
                { scale: 1 },
                CARD.slide / 2,
                0,
                'back.out(2)'
            )
        }
    })
}

// The end: each seat's cash counts up from nothing in the ranked list, the last place first.
function planEnd(motion: TableMotion, to: Step['to'], moves: Moves) {
    const ranking = rankingOf(to).toReversed()
    moves.push((context) => {
        ranking.forEach((seat, index) => {
            countAt(motion, context, endCashKey(seat.playerId), {
                from: 0,
                to: seat.cash,
                position: index * END.stagger,
                time: END.count
            })
        })
    })
}
