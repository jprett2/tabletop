import { afterEach, describe, expect, it, vi } from 'vitest'
import { AnimationContext, type GameStateChangeListener } from '@tabletop/frontend-components'
import {
    ActionType,
    RAILROAD_COLOURS,
    cubeVpTotal,
    cubesLeft,
    isAwardShare,
    isFinishBuild,
    isPayDividends,
    isPlaceBid,
    isPlaceCube,
    type RailroadId
} from '@tabletop/gulf-mobile-ohio'
import { boardGeometry } from '$lib/utils/boardGeometry.js'
import { useLargeBoard } from '$lib/testing/sessionHarness.js'
import { scriptedStep, type TransitionStep } from '$lib/testing/transitionSteps.js'
import {
    BOARD_FRAME_KEY,
    BOARD_KEY,
    CERTIFICATE_KEY,
    TableMotion,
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
    type Box,
    type MotionTarget,
    type State
} from './motion.svelte.js'
import { endOf, placedCubeOf, rankSlides } from './plan.js'
import {
    AWARD,
    AVAILABLE,
    BID,
    COLOUR,
    COUNT,
    DROP,
    FLIGHT,
    FLIP,
    MARKER,
    QUICK,
    RANKS,
    tableAnimator
} from './tableAnimator.js'

useLargeBoard()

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

function put({ motion, elements }: Drawn, key: string, rect: Box): FakeElement {
    const element = new FakeElement(rect)
    elements.set(key, element)
    motion.register(key, element)
    return element
}

/**
 * The table drawn for a state: the layer, the map at one pixel a map unit, each seat's VP, cash,
 * card and status chip, the auction's tokens and certificate, the status block's sale spaces and
 * Cubes left rows, and each railroad's card, band and dividend.
 */
function drawn(state: State, live: () => number = () => 0): Drawn {
    const table: Drawn = { motion: new TableMotion(live), elements: new Map() }
    const geometry = boardGeometry(state.board)
    table.motion.setLayer(new FakeElement({ left: 0, top: 0, width: 6000, height: 6000 }))
    put(table, BOARD_KEY, { left: 0, top: 0, width: geometry.width, height: geometry.height })
    put(table, BOARD_FRAME_KEY, { left: 0, top: 0, width: geometry.width, height: geometry.height })
    state.players.forEach((player, index) => {
        const top = 100 + index * 80
        put(table, playerCardKey(player.playerId), { left: 5000, top, width: 200, height: 70 })
        put(table, vpKey(player.playerId), { left: 5150, top, width: 30, height: 20 })
        put(table, cashKey(player.playerId), { left: 5150, top: top + 30, width: 30, height: 20 })
        put(table, statusSeatKey(player.playerId), {
            left: 4000 + index * 31,
            top: 50,
            width: 24,
            height: 24
        })
        put(table, auctionSeatKey(player.playerId), {
            left: 3000 + index * 80,
            top: 10,
            width: 70,
            height: 30
        })
        put(table, bidderCircleKey(player.playerId), {
            left: 3000 + index * 80,
            top: 11,
            width: 28,
            height: 28
        })
    })
    put(table, CERTIFICATE_KEY, { left: 2800, top: 5, width: 75, height: 50 })
    for (const space of [0, 1, 2]) {
        put(table, saleSpaceKey(space), {
            left: 4000 + space * 60,
            top: 200,
            width: 50,
            height: 20
        })
    }
    RAILROAD_COLOURS.forEach((colour, index) => {
        put(table, cubesRowKey(colour), {
            left: 4000,
            top: 300 + index * 24,
            width: 200,
            height: 22
        })
    })
    state.board.railroads.forEach((railroad, index) => {
        const left = 100 * index
        put(table, railroadCardKey(railroad.id), { left, top: 5500, width: 96, height: 80 })
        put(table, cardBandKey(railroad.id), { left, top: 5500, width: 96, height: 20 })
        put(table, dividendKey(railroad.id), { left: left + 60, top: 5530, width: 20, height: 16 })
    })
    return table
}

/** Draws the cubes a step adds as the map would once it shows the step's track. */
function drawCubes(table: Drawn, state: State) {
    for (const [hexId, railroadIds] of Object.entries(state.track)) {
        for (const railroadId of railroadIds ?? []) {
            const key = cubeKey(hexId, railroadId)
            if (!table.elements.has(key))
                put(table, key, { left: 0, top: 0, width: 10, height: 10 })
        }
    }
}

/** Draws the flyers the layer would draw for the motion's flyers, once they mount. */
function drawFlyers(table: Drawn) {
    for (const flyer of table.motion.flyers) {
        if (!table.elements.has(flyer.key))
            put(table, flyer.key, { left: 0, top: 0, width: 30, height: 20 })
    }
}

/** Draws the end panel's tiles, two a row, each player's tile in its place by rank. */
function drawEndTiles(table: Drawn) {
    const end = table.motion.endAhead
    end?.ranking.forEach((row, index) => {
        const element = put(table, endSlotKey(index), {
            left: 10 + (index % 2) * 200,
            top: 100 + Math.floor(index / 2) * 40,
            width: 190,
            height: 36
        })
        table.elements.set(endTileKey(row.playerId), element)
        table.motion.register(endTileKey(row.playerId), element)
    })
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

/**
 * Plays one step to its listener with the timeline paused; between the call and the await, the
 * table draws what the motion shows ahead (`draw`), as Svelte would on the next tick.
 */
async function play(
    table: Drawn,
    {
        from,
        to,
        action
    }: Pick<TransitionStep, 'from' | 'to'> & { action?: TransitionStep['action'] },
    {
        kind = action ? 'own-action' : 'undo',
        draw = () => undefined
    }: { kind?: 'own-action' | 'other-action' | 'undo' | 'history'; draw?: () => void } = {}
): Promise<AnimationContext> {
    const listener: GameStateChangeListener<State> = tableAnimator(table.motion)
    const animationContext = new AnimationContext()
    animationContext.actionTimeline.pause()
    opened.push(animationContext)
    const playing = listener({ kind, from, to, action, animationContext })
    drawCubes(table, to)
    draw()
    // The flyers mount after the step's last tick: drawn as soon as the motion lists them.
    for (let pass = 0; pass < 4; pass++) {
        await Promise.resolve()
        drawFlyers(table)
    }
    await playing
    return animationContext
}

function seek(animationContext: AnimationContext, time: number) {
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
    const match = /translate\((-?[\d.e-]+)px, (-?[\d.e-]+)px\)/.exec(
        element.props.get('transform') ?? ''
    )
    return match ? { x: Number(match[1]), y: Number(match[2]) } : { x: NaN, y: NaN }
}

function ofType(type: ActionType, also: (step: TransitionStep) => boolean = () => true) {
    return scriptedStep((step) => step.action.type === type && also(step))
}

function decided(step: TransitionStep): boolean {
    return step.to.auction !== undefined && step.to.bidding().winner !== undefined
}

function scoringCube(): TransitionStep {
    return ofType(ActionType.PlaceCube, (step) =>
        isPlaceCube(step.action) && step.action.metadata
            ? cubeVpTotal(step.action.metadata.vp) > 0
            : false
    )
}

describe('the table animator: cubes', () => {
    it('drops a placed cube into its hex: drawn ahead of the state, from above and unseen, landing in place', async () => {
        const step = scoringCube()
        const table = drawn(step.from)
        const animationContext = await play(table, step)
        expect(table.motion.track(step.from.track)).toEqual(step.to.track)
        const placed = placedCubeOf(step.action)
        const cube = get(table, cubeKey(placed?.hexId ?? '', placed?.railroadId ?? ''))
        expect(translate(cube).y).toBe(-DROP.height)
        expect(cube.props.get('opacity')).toBe('0')
        playThrough(animationContext)
        expect(translate(cube).y).toBe(0)
        expect(cube.props.get('opacity')).toBe('1')
        table.motion.settle()
        expect(cube.props.size).toBe(0)
        expect(table.motion.track(step.from.track)).toEqual(step.from.track)
    })

    it('pops a cube in within 200 ms without an action, and takes one away at once', async () => {
        const step = scoringCube()
        const table = drawn(step.from)
        const forward = await play(table, { from: step.from, to: step.to })
        expect(forward.actionTimeline.duration()).toBeLessThanOrEqual(0.2)
        expect(QUICK.pop).toBeLessThanOrEqual(0.2)
        expect(table.motion.flyers).toEqual([])
        table.motion.settle()
        const back = await play(table, { from: step.to, to: step.from })
        expect(back.actionTimeline.duration()).toBe(0)
        expect(table.motion.track(step.to.track)).toEqual(step.from.track)
    })

    it('sends the cube’s "+n" from its hex to the placer’s VP once it has landed, the VP counting up as it lands', async () => {
        const step = scoringCube()
        const placed = placedCubeOf(step.action)
        if (!placed) throw Error('No placed cube')
        const table = drawn(step.from)
        const animationContext = await play(table, step)
        const key = `placed:${placed.hexId}`
        expect(table.motion.flyers).toEqual([
            expect.objectContaining({ key, kind: 'figure', text: `+${placed.vp}` })
        ])
        const vp = step.from.getPlayerState(placed.playerId).vp
        seek(animationContext, DROP.fall)
        expect(table.motion.shown(vpKey(placed.playerId), vp)).toBe(vp)
        const lands = DROP.fall + FLIGHT.rise + FLIGHT.fly
        seek(animationContext, lands + COUNT.time)
        expect(table.motion.shown(vpKey(placed.playerId), vp)).toBe(vp + placed.vp)
        const target = get(table, vpKey(placed.playerId)).rect
        expect(translate(get(table, key))).toEqual({
            x: target.left + target.width / 2,
            y: target.top + target.height / 2
        })
        table.motion.settle()
        expect(table.motion.flyers).toEqual([])
        expect(table.motion.shown(vpKey(placed.playerId), vp)).toBe(vp)
    })

    it('turns a railroad the cube made available plain once the cube lands, its card nodding', async () => {
        const step = ofType(ActionType.PlaceCube, (found) =>
            isPlaceCube(found.action)
                ? (found.action.metadata?.madeAvailable.length ?? 0) > 0
                : false
        )
        const [railroadId] = placedCubeOf(step.action)?.madeAvailable ?? []
        if (!railroadId) throw Error('Nothing made available')
        const table = drawn(step.from)
        const animationContext = await play(table, step)
        seek(animationContext, DROP.fall - 0.01)
        expect(
            table.motion.railroads(step.from.railroads)[railroadId]?.status ?? 'unavailable'
        ).toBe('unavailable')
        seek(animationContext, DROP.fall + AVAILABLE.nod / 2)
        expect(table.motion.railroads(step.from.railroads)[railroadId]?.status).toBe('available')
        expect(get(table, railroadCardKey(railroadId)).props.get('transform')).toBe(
            `scale(${AVAILABLE.swell})`
        )
        table.motion.settle()
        expect(table.motion.railroads(step.from.railroads)).toBe(step.from.railroads)
    })
})

describe('the table animator: a charter’s colour and the auctions', () => {
    it('drops one cube from the colour’s Cubes left row onto the card’s band, which turns the colour as it lands', async () => {
        const step = ofType(ActionType.ChooseColour)
        const railroadId = step.from.building?.railroadId
        if (!railroadId) throw Error('No charter under way')
        const chartered = step.to.railroads[railroadId]
        if (chartered?.status !== 'chartered') throw Error('No colour chosen')
        const table = drawn(step.from)
        const animationContext = await play(table, step)
        const key = `colour:${railroadId}`
        expect(table.motion.flyers).toEqual([
            expect.objectContaining({ key, kind: 'cube', colour: chartered.colour })
        ])
        const row = get(table, cubesRowKey(chartered.colour)).rect
        expect(translate(get(table, key))).toEqual({
            x: row.left + row.width / 2,
            y: row.top + row.height / 2
        })
        const before = cubesLeft(step.from, chartered.colour)
        seek(animationContext, COUNT.time)
        expect(table.motion.shown(cubesLeftKey(chartered.colour), before)).toBe(
            cubesLeft(step.to, chartered.colour)
        )
        expect(table.motion.railroads(step.from.railroads)).toBe(step.from.railroads)
        seek(animationContext, COLOUR.fly)
        const band = get(table, cardBandKey(railroadId)).rect
        expect(translate(get(table, key))).toEqual({
            x: band.left + band.width / 2,
            y: band.top + band.height / 2
        })
        expect(table.motion.railroads(step.from.railroads)[railroadId]?.status).toBe('chartered')
    })

    it('ticks a bid up on its token, slides the gold ring to the next bidder and greys any seat it put out', async () => {
        const step = ofType(ActionType.PlaceBid, (found) => !decided(found))
        if (!isPlaceBid(step.action)) throw Error('No bid')
        const bidder = step.action.playerId
        const next = step.to.bidding().currentBidderId ?? ''
        const table = drawn(step.from)
        const animationContext = await play(table, step)
        expect(get(table, bidderCircleKey(bidder)).props.get('box-shadow')).toBe('none')
        const ring = table.motion.flyers.find((flyer) => flyer.key === 'ring')
        expect(ring).toEqual(expect.objectContaining({ kind: 'ring', size: 28 }))
        playThrough(animationContext)
        expect(table.motion.shown(bidKey(bidder), undefined)).toBe(step.action.amount)
        const circle = get(table, bidderCircleKey(next)).rect
        expect(translate(get(table, 'ring'))).toEqual({
            x: circle.left + circle.width / 2,
            y: circle.top + circle.height / 2
        })
        for (const playerId of step.action.metadata?.withdrawnPlayerIds ?? []) {
            expect(table.motion.flagged(outKey(playerId))).toBe(true)
        }
        expect(BID.ring).toBeLessThanOrEqual(0.4)
    })

    it('greys a seat that drops out as it dips, and moves the ring on only while the auction stays open', async () => {
        const open = ofType(ActionType.DropOut, (found) => !decided(found))
        const dropper = open.action.playerId
        if (!dropper) throw Error('No seat dropped out')
        const table = drawn(open.from)
        const animationContext = await play(table, open)
        const seat = get(table, auctionSeatKey(dropper))
        expect(table.motion.flagged(outKey(dropper))).toBe(false)
        seek(animationContext, BID.dip / 2)
        expect(seat.props.get('transform')).toBe(`scale(${BID.shrink})`)
        expect(table.motion.flagged(outKey(dropper))).toBe(true)
        expect(table.motion.flyers.map((flyer) => flyer.key)).toEqual(['ring'])
        table.motion.settle()
        expect(table.motion.flagged(outKey(dropper))).toBe(false)
        expect(seat.props.size).toBe(0)

        const closing = ofType(ActionType.DropOut, decided)
        const last = drawn(closing.from)
        await play(last, closing)
        expect(last.motion.flyers).toEqual([])
    })

    it('slides a won share’s certificate to the winner’s card, the holder and the price shown as it lands', async () => {
        const step = ofType(ActionType.AwardShare, (found) =>
            isAwardShare(found.action) ? (found.action.metadata?.price ?? 0) > 0 : false
        )
        if (!isAwardShare(step.action) || !step.action.metadata) throw Error('No share won')
        const winner = step.action.playerId
        const table = drawn(step.from)
        const animationContext = await play(table, step)
        const certificate = get(table, CERTIFICATE_KEY)
        expect(certificate.props.get('transform')).toBe(
            `translate(0px, 0px) rotate(${AWARD.tilt}deg) scale(1)`
        )
        seek(animationContext, AWARD.slide - 0.01)
        expect(table.motion.shares(step.from.shares)).toBe(step.from.shares)
        seek(animationContext, AWARD.slide)
        const card = get(table, playerCardKey(winner)).rect
        const cert = certificate.rect
        expect(translate(certificate)).toEqual({
            x: card.left + card.width / 2 - (cert.left + cert.width / 2),
            y: card.top + card.height / 2 - (cert.top + cert.height / 2)
        })
        expect(table.motion.shares(step.from.shares)).toBe(step.to.shares)
        const cash = step.from.getPlayerState(winner).cash
        seek(animationContext, AWARD.slide + COUNT.time)
        expect(table.motion.shown(cashKey(winner), cash)).toBe(cash - step.action.metadata.price)
    })

    it('turns a Charter over from "$5" to "$3" when its Common share is put up', async () => {
        const step = ofType(ActionType.AuctionCommon)
        const railroadId = isAuctionCommonStep(step)
        const table = drawn(step.from)
        const animationContext = await play(table, step)
        const dividend = get(table, dividendKey(railroadId))
        expect(dividend.props.get('transform')).toBe('scaleY(1)')
        seek(animationContext, FLIP.half - 0.01)
        expect(table.motion.shares(step.from.shares)[railroadId]?.charterFlipped).toBe(false)
        seek(animationContext, FLIP.half)
        expect(dividend.props.get('transform')).toBe('scaleY(0)')
        expect(table.motion.shares(step.from.shares)[railroadId]?.charterFlipped).toBe(true)
        playThrough(animationContext)
        expect(dividend.props.get('transform')).toBe('scaleY(1)')
    })
})

function isAuctionCommonStep(step: TransitionStep): RailroadId {
    const railroadId = step.to.auction?.railroadId
    if (!railroadId) throw Error('No Common share put up')
    return railroadId
}

describe('the table animator: the sale marker, dividends and the end', () => {
    it('steps the sale marker on after a Common build, its space empty while it moves', async () => {
        const step = ofType(ActionType.FinishBuild, (found) =>
            isFinishBuild(found.action) ? found.action.metadata?.saleMarker !== undefined : false
        )
        const table = drawn(step.from)
        const animationContext = await play(table, step)
        expect(table.motion.flyers.map((flyer) => flyer.key)).toEqual(['sale-marker'])
        seek(animationContext, MARKER.step / 2)
        expect(table.motion.saleMarker(step.from.saleMarker)).toBe(-1)
        playThrough(animationContext)
        const space = get(table, saleSpaceKey(step.to.saleMarker)).rect
        expect(translate(get(table, 'sale-marker'))).toEqual({
            x: space.left + space.width / 2,
            y: space.top + space.height / 2
        })
        expect(table.motion.saleMarker(step.from.saleMarker)).toBe(step.to.saleMarker)
    })

    it('sends "+$n" from the marker’s space to each paid seat’s cash, then returns the marker to Start', async () => {
        const step = ofType(ActionType.PayDividends)
        const payouts = isPayDividends(step.action) ? (step.action.metadata?.payouts ?? {}) : {}
        const paid = step.from.turnManager.turnOrder.filter(
            (playerId) => (payouts[playerId] ?? 0) > 0
        )
        const table = drawn(step.from)
        const animationContext = await play(table, step)
        expect(
            table.motion.flyers.flatMap((flyer) => (flyer.kind === 'figure' ? [flyer.text] : []))
        ).toEqual(paid.map((playerId) => `+$${payouts[playerId]}`))
        // The last figure lands after the others, one stagger apart.
        expect(animationContext.actionTimeline.duration()).toBeCloseTo(
            (paid.length - 1) * FLIGHT.stagger +
                FLIGHT.rise +
                FLIGHT.fly +
                Math.max(FLIGHT.fade, COUNT.time)
        )
        seek(animationContext, FLIGHT.rise / 2)
        expect(table.motion.saleMarker(step.from.saleMarker)).toBe(2)
        playThrough(animationContext)
        expect(table.motion.saleMarker(step.from.saleMarker)).toBe(0)
        for (const playerId of paid) {
            const cash = step.from.getPlayerState(playerId).cash
            expect(table.motion.shown(cashKey(playerId), cash)).toBe(
                cash + (payouts[playerId] ?? 0)
            )
        }
    })

    it('shows the end panel and slides each rank from its place in turn order into its place by final VP', async () => {
        const step = ofType(ActionType.EndGame)
        const end = endOf(step.action)
        if (!end) throw Error('No end')
        const table = drawn(step.from)
        const animationContext = await play(table, step, { draw: () => drawEndTiles(table) })
        expect(table.motion.endAhead).toEqual(end)
        const moving = rankSlides(end, step.action).filter(
            (slide) => slide.fromSlot !== slide.toSlot
        )
        expect(moving.length).toBeGreaterThan(0)
        for (const slide of moving) {
            const tile = get(table, endTileKey(slide.playerId))
            const home = get(table, endSlotKey(slide.toSlot)).rect
            const start = get(table, endSlotKey(slide.fromSlot)).rect
            expect(tile.props.get('transform')).toBe(
                `translate(${start.left - home.left}px, ${start.top - home.top}px)`
            )
        }
        expect(animationContext.actionTimeline.duration()).toBeGreaterThanOrEqual(
            moving.length > 0 ? RANKS.wait + RANKS.slide : 0
        )
        playThrough(animationContext)
        for (const slide of moving) {
            expect(get(table, endTileKey(slide.playerId)).props.get('transform')).toBe(
                'translate(0px, 0px)'
            )
        }
        table.motion.settle()
        expect(table.motion.endAhead).toBeUndefined()
    })
})

describe('the table animator: reduced motion and a newer state', () => {
    it('with reduced motion every change is instant: nothing is drawn ahead, flown or written', async () => {
        reduceMotion()
        for (const step of [
            scoringCube(),
            ofType(ActionType.PayDividends),
            ofType(ActionType.EndGame)
        ]) {
            const table = drawn(step.from)
            const animationContext = await play(table, step)
            expect(animationContext.actionTimeline.duration()).toBe(0)
            expect(table.motion.flyers).toEqual([])
            expect(table.motion.track(step.from.track)).toBe(step.from.track)
            expect(table.motion.endAhead).toBeUndefined()
            expect([...table.elements.values()].every((element) => element.props.size === 0)).toBe(
                true
            )
        }
    })

    it('moves nothing while no table is drawn', async () => {
        const step = scoringCube()
        const table = drawn(step.from)
        table.motion.setLayer(undefined)
        const animationContext = await play(table, step)
        expect(animationContext.actionTimeline.duration()).toBe(0)
        expect(table.motion.track(step.from.track)).toBe(step.from.track)
    })

    it('ends a running animation at once when a newer state of the live game arrives, and the later steps move nothing', async () => {
        const step = scoringCube()
        let live = 10
        const table = drawn(step.from, () => live)
        const animationContext = await play(table, step)
        expect(table.motion.flyers.length).toBeGreaterThan(0)
        live = 11
        // A frame of the step, as the platform plays it, sees the live game has moved on.
        animationContext.actionTimeline.progress(0.3)
        await Promise.resolve()
        expect(table.motion.interrupted).toBe(true)
        expect(table.motion.flyers).toEqual([])
        expect([...table.elements.values()].every((element) => element.props.size === 0)).toBe(true)
        const later = await play(table, ofType(ActionType.PayDividends))
        expect(later.actionTimeline.duration()).toBe(0)
        table.motion.settle()
        expect(table.motion.interrupted).toBe(false)
    })

    it('ends the step itself when the live game moves on while it plays', async () => {
        const step = scoringCube()
        let live = 10
        const table = drawn(step.from, () => live)
        // The first step of a change records the live game's count; a second one sees it moved.
        table.motion.begin({ kind: 'other-action', action: step.action })
        live = 11
        const animationContext = await play(table, step, { kind: 'other-action' })
        expect(animationContext.actionTimeline.duration()).toBe(0)
        expect(table.motion.interrupted).toBe(true)
    })
})
