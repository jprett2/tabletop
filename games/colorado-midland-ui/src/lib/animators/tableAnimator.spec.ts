import { afterEach, describe, expect, it, vi } from 'vitest'
import { AnimationContext, type GameStateChangeListener } from '@tabletop/frontend-components'
import {
    ActionType,
    DISTRICT_IDS,
    RAILROAD_IDS,
    coloradoBoard,
    districtsHeld,
    isBuildTrack,
    isCloseMines,
    isPlaceClaim,
    isScoreMines,
    legalPlacements
} from '@tabletop/colorado-midland'
import { grownTrack } from '@tabletop/colorado-midland/testing'
import { BOARD_HEIGHT, BOARD_WIDTH } from '$lib/utils/boardGeometry.js'
import {
    act,
    edited,
    hydrated,
    playRound,
    refillAll,
    setUpTable,
    startTable,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import { stepOf, type TransitionStep } from '$lib/testing/transitionSteps.js'
import {
    ACTION_ROW_KEY,
    BOARD_FRAME_KEY,
    BOARD_KEY,
    TableMotion,
    claimChoiceKey,
    cubeKey,
    locomotiveKey,
    mineRowKey,
    mineScoreKey,
    railroadCardKey,
    seatNameKey,
    statusSeatKey,
    vpKey,
    type Box,
    type MotionTarget,
    type State
} from './motion.svelte.js'
import {
    CLOSING,
    COUNT,
    DROP,
    FLIGHT,
    LOCOMOTIVE,
    QUICK,
    REFILL,
    SCORING,
    TAKEOVER,
    tableAnimator
} from './tableAnimator.js'

const board = coloradoBoard()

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
 * The table drawn for a state: the layer, the map at one pixel a map unit, a VP figure per seat,
 * a row a Mine Track position, a claim button per district, the cards and the status chips.
 */
function drawn(state: State, live: () => number = () => 0): Drawn {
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
    state.players.forEach((player, index) => {
        put(vpKey(player.playerId), { left: 3000, top: 100 + index * 80, width: 30, height: 20 })
        put(locomotiveKey(player.playerId), {
            left: 2900,
            top: 100 + index * 80,
            width: 20,
            height: 13
        })
        put(seatNameKey(player.playerId), {
            left: 2800,
            top: 100 + index * 80,
            width: 60,
            height: 16
        })
    })
    state.turnManager.turnOrder.forEach((playerId, index) => {
        put(statusSeatKey(playerId), { left: 2000 + index * 31, top: 50, width: 24, height: 24 })
    })
    state.mineTrack.forEach((_, position) => {
        put(mineRowKey(position), { left: 2400, top: 200 + position * 34, width: 250, height: 34 })
        put(mineScoreKey(position), { left: 2620, top: 205 + position * 34, width: 28, height: 20 })
    })
    for (const districtId of DISTRICT_IDS) {
        put(claimChoiceKey(districtId), { left: 100, top: 12, width: 80, height: 36 })
    }
    RAILROAD_IDS.forEach((railroadId, index) => {
        put(railroadCardKey(railroadId), { left: 100 * index, top: 1500, width: 96, height: 58 })
    })
    return { motion, elements }
}

/** Draws the cubes a step adds as the map would once it shows the step's track. */
function drawCubes({ motion, elements }: Drawn, state: State) {
    for (const [hexId, railroadIds] of Object.entries(state.track)) {
        for (const railroadId of railroadIds ?? []) {
            const key = cubeKey(hexId, railroadId)
            if (elements.has(key)) continue
            const element = new FakeElement()
            elements.set(key, element)
            motion.register(key, element)
        }
    }
}

/** Draws the flyers the layer would draw for the motion's flyers, once they mount. */
function drawFlyers({ motion, elements }: Drawn, keys: readonly string[]) {
    for (const key of keys) {
        const element = new FakeElement()
        elements.set(key, element)
        motion.register(key, element)
    }
}

function get(drawnTable: Drawn, key: string): FakeElement {
    const element = drawnTable.elements.get(key)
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

async function play(
    listener: GameStateChangeListener<State>,
    {
        from,
        to,
        action
    }: Pick<TransitionStep, 'from' | 'to'> & { action?: TransitionStep['action'] },
    kind: 'own-action' | 'other-action' | 'undo' | 'history' = action ? 'own-action' : 'undo'
): Promise<AnimationContext> {
    const animationContext = new AnimationContext()
    animationContext.actionTimeline.pause()
    opened.push(animationContext)
    await listener({ kind, from, to, action, animationContext })
    return animationContext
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

function firstRailroad(): TransitionStep {
    const before = startTable()
    return stepOf(
        before,
        act(before, { type: ActionType.ChooseFirstRailroad, railroadId: 'railroad.blue' }),
        ActionType.ChooseFirstRailroad
    )
}

// A placement into the top mine's district, beside Blue's track, paying its Big Bonus.
function bigBonusStep(): TransitionStep {
    let table = setUpTable()
    const top = hydrated(table).mineTrack[0]
    if (!top) throw Error('No mine at the top')
    const districtHex = board.districtHexId(top.districtId)
    const [beside] = board.adjacentHexIds(districtHex)
    table = act(
        edited(table, (state) => {
            state.track = { ...state.track, [beside]: ['railroad.blue'] }
        }),
        { type: ActionType.Build }
    )
    return stepOf(
        table,
        act(table, {
            type: ActionType.BuildTrack,
            railroadId: 'railroad.blue',
            hexId: districtHex
        }),
        ActionType.BuildTrack
    )
}

// A round's end where Blue has reached the top three mines' districts, so they score.
function roundEnd(): { before: PlayedTable; after: PlayedTable } {
    const table = setUpTable()
    const before = edited(table, (state) => {
        const reached = state.mineTrack
            .slice(0, 3)
            .flatMap((mine) => (mine ? [board.districtHexId(mine.districtId)] : []))
        state.track = {
            ...state.track,
            ...Object.fromEntries(reached.map((hexId) => [hexId, ['railroad.blue']]))
        }
    })
    return { before, after: playRound(before) }
}

function takeoverStep(): TransitionStep {
    const table = setUpTable()
    const grown = grownTrack(board, hydrated(table), 'railroad.blue', 30)
    let building = act(
        edited(table, (state) => {
            state.track = grown
        }),
        { type: ActionType.Build }
    )
    const state = hydrated(building)
    const last = legalPlacements(board, state, state.building?.pointsLeft ?? 0).find(
        (placement) => placement.railroadId === 'railroad.blue'
    )
    if (!last) throw Error('Blue has nowhere to go')
    building = act(building, {
        type: ActionType.BuildTrack,
        railroadId: 'railroad.blue',
        hexId: last.hexId
    })
    return stepOf(
        building,
        act(building, { type: ActionType.TakeOverGroup, groupId: 'railroad.green' }),
        ActionType.TakeOverGroup
    )
}

function translateY(element: FakeElement): number {
    const match = /translate\(0px, (-?[\d.]+)px\)/.exec(element.props.get('transform') ?? '')
    return match ? Number(match[1]) : NaN
}

describe('the table animator: cubes', () => {
    it('drops a start cube on its city: drawn ahead of the state, from above and unseen, landing in its hex', async () => {
        const step = firstRailroad()
        const table = drawn(step.from)
        const listener = tableAnimator(table.motion)
        const playing = play(listener, step)
        // The map draws the step's track at once, so the new cube mounts before it moves.
        expect(table.motion.track(step.from.track)).toEqual(step.to.track)
        drawCubes(table, step.to)
        const animationContext = await playing
        const cube = get(table, cubeKey(board.cityHexId('denver'), 'railroad.blue'))
        expect(translateY(cube)).toBe(-DROP.height)
        expect(cube.props.get('opacity')).toBe('0')
        expect(animationContext.actionTimeline.duration()).toBeCloseTo(DROP.fall)
        playThrough(animationContext)
        expect(translateY(cube)).toBe(0)
        expect(cube.props.get('opacity')).toBe('1')
        table.motion.settle()
        expect(cube.props.size).toBe(0)
        expect(table.motion.track(step.from.track)).toEqual(step.from.track)
    })

    it('pops a cube in within 200 ms without an action, and takes one away at once', async () => {
        const step = firstRailroad()
        const table = drawn(step.from)
        const listener = tableAnimator(table.motion)
        const playing = play(listener, { from: step.from, to: step.to })
        drawCubes(table, step.to)
        const forward = await playing
        expect(forward.actionTimeline.duration()).toBeLessThanOrEqual(0.2)
        expect(QUICK.pop).toBeLessThanOrEqual(0.2)
        expect(table.motion.flyers).toEqual([])
        table.motion.settle()
        const back = await play(listener, { from: step.to, to: step.from })
        expect(back.actionTimeline.duration()).toBe(0)
        expect(table.motion.track(step.to.track)).toEqual(step.from.track)
    })
})

describe('the table animator: Big Bonus and VP', () => {
    it('sends a "+1" from the district to each payee’s VP once the cube has landed, the VP counting up as it lands', async () => {
        const step = bigBonusStep()
        const table = drawn(step.from)
        const payees = isBuildTrack(step.action) ? (step.action.metadata?.bigBonusPayees ?? []) : []
        expect(payees.length).toBeGreaterThan(0)
        drawFlyers(
            table,
            payees.map((playerId) => `bonus:${playerId}`)
        )
        const playing = play(tableAnimator(table.motion), step)
        drawCubes(table, step.to)
        const animationContext = await playing

        const figures = table.motion.flyers.filter((flyer) => flyer.kind === 'figure')
        expect(figures.map((flyer) => flyer.kind === 'figure' && flyer.text)).toEqual(
            payees.map(() => '+1')
        )
        const lands =
            DROP.fall +
            DROP.settle +
            (payees.length - 1) * FLIGHT.stagger +
            FLIGHT.rise +
            FLIGHT.fly
        expect(animationContext.actionTimeline.duration()).toBeCloseTo(
            Math.max(lands + FLIGHT.fade, lands + COUNT.time)
        )
        for (const playerId of payees) {
            const before = step.from.getPlayerState(playerId).vp
            expect(table.motion.shown(vpKey(playerId), before)).toBe(before)
        }
        playThrough(animationContext)
        for (const playerId of payees) {
            const before = step.from.getPlayerState(playerId).vp
            expect(table.motion.shown(vpKey(playerId), before)).toBe(
                step.to.getPlayerState(playerId).vp
            )
            // The figure ends on the seat's VP, faded.
            const flyer = get(table, `bonus:${playerId}`)
            expect(flyer.props.get('opacity')).toBe('0')
            expect(flyer.props.get('transform')).toContain('translate(3015px')
        }
    })
})

describe('the table animator: the round’s end', () => {
    it('pulses each scoring row in turn, top to bottom, and flies its "+n" to the owner’s VP', async () => {
        const { before, after } = roundEnd()
        const step = stepOf(before, after, ActionType.ScoreMines)
        const scores = isScoreMines(step.action)
            ? (step.action.metadata?.scores ?? []).filter((score) => score.vp > 0)
            : []
        expect(scores.length).toBeGreaterThan(1)
        const table = drawn(step.from)
        drawFlyers(
            table,
            scores.map((score) => `score:${score.position}`)
        )
        const animationContext = await play(tableAnimator(table.motion), step, 'other-action')

        expect(
            table.motion.flyers.map((flyer) => (flyer.kind === 'figure' ? flyer.text : ''))
        ).toEqual(scores.map((score) => `+${score.vp}`))
        // Row n begins its pulse n gaps in, so the rows go top to bottom.
        const first = get(table, mineRowKey(scores[0]?.position ?? -1))
        const second = get(table, mineRowKey(scores[1]?.position ?? -1))
        animationContext.actionTimeline.progress(0)
        animationContext.actionTimeline.time(SCORING.pulse / 2)
        expect(first.props.get('transform')).toBe(`scale(${SCORING.swell})`)
        expect(second.props.get('transform')).toBe('scale(1)')
        animationContext.actionTimeline.time(SCORING.gap + SCORING.pulse / 2)
        expect(second.props.get('transform')).toBe(`scale(${SCORING.swell})`)
        playThrough(animationContext)
        expect(first.props.get('transform')).toBe('scale(1)')
        for (const player of step.to.players) {
            const was = step.from.getPlayerState(player.playerId).vp
            expect(table.motion.shown(vpKey(player.playerId), was)).toBe(player.vp)
        }
    })

    it('fades the closed rows and slides the rows below up into the room', async () => {
        const { before, after } = roundEnd()
        const step = stepOf(before, after, ActionType.CloseMines)
        const closed = isCloseMines(step.action)
            ? (step.action.metadata?.closed ?? []).map((mine) => mine.position)
            : []
        const table = drawn(step.from)
        const animationContext = await play(tableAnimator(table.motion), step, 'other-action')
        expect(animationContext.actionTimeline.duration()).toBeCloseTo(
            Math.max(CLOSING.fade, CLOSING.slideAt + CLOSING.slide)
        )
        playThrough(animationContext)
        for (const position of closed) {
            expect(get(table, mineRowKey(position)).props.get('opacity')).toBe('0')
        }
        // Each staying mine's row ends where the engine puts it: 34 px a position up per closed
        // row above it.
        step.from.mineTrack.forEach((mine, position) => {
            if (!mine || closed.includes(position)) return
            const target = step.to.mineTrack.findIndex((held) => held?.mineId === mine.mineId)
            const row = get(table, mineRowKey(position))
            if (target === position) {
                expect(row.props.has('transform')).toBe(false)
            } else {
                expect(translateY(row)).toBe((target - position) * 34)
            }
        })
        table.motion.settle()
        for (const position of closed) {
            expect(get(table, mineRowKey(position)).props.size).toBe(0)
        }
    })

    it('slides a refill claim from the button pressed into its position', async () => {
        const before = playRound(setUpTable())
        const after = act(before, {
            type: ActionType.PlaceClaim,
            districtId: refillDistrict(before)
        })
        const step = stepOf(before, after, ActionType.PlaceClaim)
        const table = drawn(step.from)
        const position = isPlaceClaim(step.action) ? (step.action.metadata?.position ?? -1) : -1
        const key = `claim:${position}`
        drawFlyers(table, [key])
        const animationContext = await play(tableAnimator(table.motion), step)
        const [flyer] = table.motion.flyers
        expect(flyer?.kind).toBe('claim')
        expect(flyer?.at).toEqual({ x: 140, y: 30 })
        expect(animationContext.actionTimeline.duration()).toBeCloseTo(REFILL.slide)
        playThrough(animationContext)
        expect(get(table, key).props.get('transform')).toBe(
            `translate(2525px, ${217 + position * 34}px) translate(-50%, -50%) scale(1)`
        )
    })

    it('moves the Locomotive to the next First Player’s name and slides the turn order’s chips', async () => {
        const before = playRound(setUpTable())
        const after = refillAll(before)
        const step = stepOf(before, after, ActionType.EndRound)
        const table = drawn(step.from)
        drawFlyers(table, ['locomotive'])
        const animationContext = await play(tableAnimator(table.motion), step, 'other-action')
        const order = step.from.turnManager.turnOrder
        const next = step.to.turnManager.turnOrder[0] ?? ''
        expect(table.motion.flyers.map((flyer) => flyer.kind)).toEqual(['locomotive'])
        // The Locomotive on the old First Player's card hides while its flyer travels.
        expect(get(table, locomotiveKey(order[0] ?? '')).props.get('opacity')).toBe('0')
        expect(animationContext.actionTimeline.duration()).toBeCloseTo(LOCOMOTIVE.move)
        playThrough(animationContext)
        const index = step.from.players.findIndex((player) => player.playerId === next)
        expect(get(table, 'locomotive').props.get('transform')).toBe(
            `translate(${2860 + LOCOMOTIVE.beside}px, ${108 + index * 80}px) translate(-50%, -50%) scale(1)`
        )
        for (const [from, playerId] of order.entries()) {
            const to = step.to.turnManager.turnOrder.indexOf(playerId)
            const chip = get(table, statusSeatKey(playerId))
            const moved = chip.props.get('transform') ?? 'translate(0px, 0px)'
            expect(moved).toBe(`translate(${(to - from) * 31}px, 0px)`)
        }
    })

    it('folds the group taken over into the railroad that took it, which nods', async () => {
        const step = takeoverStep()
        const table = drawn(step.from)
        const animationContext = await play(tableAnimator(table.motion), step)
        expect(animationContext.actionTimeline.duration()).toBeCloseTo(TAKEOVER.fold + TAKEOVER.nod)
        playThrough(animationContext)
        const green = get(table, railroadCardKey('railroad.green'))
        expect(green.props.get('opacity')).toBe('0')
        // Green (fourth) ends on Blue (second): two cards to the left.
        expect(green.props.get('transform')).toBe(
            `translate(-200px, 0px) scale(${TAKEOVER.shrink})`
        )
        expect(get(table, railroadCardKey('railroad.blue')).props.get('transform')).toBe('scale(1)')
    })
})

// The refilling seat's first district held.
function refillDistrict(table: PlayedTable) {
    const state = hydrated(table)
    const playerId = state.turnManager.currentTurn()?.playerId ?? state.activePlayerIds[0] ?? ''
    const [districtId] = districtsHeld(state.getPlayerState(playerId).holdings)
    if (!districtId) throw Error('No claim to refill with')
    return districtId
}

describe('the table animator: reduced motion, no table, and a new state', () => {
    it('makes every change at once with reduced motion, even with an action', async () => {
        reduceMotion()
        const step = bigBonusStep()
        const table = drawn(step.from)
        const animationContext = await play(tableAnimator(table.motion), step)
        expect(animationContext.actionTimeline.duration()).toBe(0)
        expect(table.motion.flyers).toEqual([])
        expect(table.motion.track(step.from.track)).toEqual(step.from.track)
    })

    it('moves nothing while no table is drawn', async () => {
        const step = bigBonusStep()
        const table = drawn(step.from)
        table.motion.setLayer(undefined)
        const animationContext = await play(tableAnimator(table.motion), step)
        expect(animationContext.actionTimeline.duration()).toBe(0)
        expect(table.motion.flyers).toEqual([])
    })

    it('ends a playing step at once when a newer state of the live game arrives, and moves nothing more until it is shown', async () => {
        const { before, after } = roundEnd()
        let live = 10
        const step = stepOf(before, after, ActionType.ScoreMines)
        const table = drawn(step.from, () => live)
        const listener = tableAnimator(table.motion)
        const animationContext = await play(listener, step, 'other-action')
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
        expect([...get(table, mineRowKey(0)).props.keys()]).toEqual([])

        // The rest of the change moves nothing; the next state shown moves again.
        const closing = stepOf(before, after, ActionType.CloseMines)
        const rest = await play(listener, closing, 'other-action')
        expect(rest.actionTimeline.duration()).toBe(0)
        table.motion.settle()
        const next = await play(listener, closing, 'other-action')
        expect(next.actionTimeline.duration()).toBeGreaterThan(0)
    })

    it('a newer state already waiting when a step begins leaves the step still', async () => {
        const { before, after } = roundEnd()
        let live = 10
        const table = drawn(stepOf(before, after, ActionType.ScoreMines).from, () => live)
        const listener = tableAnimator(table.motion)
        await play(listener, stepOf(before, after, ActionType.ScoreMines), 'other-action')
        live = 11
        const closing = await play(
            listener,
            stepOf(before, after, ActionType.CloseMines),
            'other-action'
        )
        expect(closing.actionTimeline.duration()).toBe(0)
        expect(table.motion.interrupted).toBe(true)
    })

    it('history replay is not ended by the live game moving on', async () => {
        const { before, after } = roundEnd()
        let live = 10
        const table = drawn(stepOf(before, after, ActionType.ScoreMines).from, () => live)
        const listener = tableAnimator(table.motion)
        await play(listener, stepOf(before, after, ActionType.ScoreMines), 'history')
        live = 11
        const closing = await play(
            listener,
            stepOf(before, after, ActionType.CloseMines),
            'history'
        )
        expect(closing.actionTimeline.duration()).toBeGreaterThan(0)
        expect(table.motion.interrupted).toBe(false)
    })

    it('drops a step still being built when the motion is ended', async () => {
        const step = bigBonusStep()
        const table = drawn(step.from)
        const playing = play(tableAnimator(table.motion), step)
        drawCubes(table, step.to)
        const animationContext = await playing
        table.motion.interrupt()
        expect(animationContext.actionTimeline.duration()).toBe(0)
        expect(table.motion.flyers).toEqual([])
        // The cubes the step drew stay until the state draws them.
        expect(table.motion.track(step.from.track)).toEqual(step.to.track)
    })
})

describe('the motion layer’s registry', () => {
    it('finds an element only where the player can see it, and lets it go when it is removed', () => {
        const motion = new TableMotion()
        motion.setLayer(new FakeElement({ left: 0, top: 0, width: 390, height: 844 }))
        const offscreen = new FakeElement({ left: 400, top: 0, width: 30, height: 20 })
        const onscreen = new FakeElement({ left: 100, top: 10, width: 30, height: 20 })
        const unregister = motion.register(vpKey('dana'), offscreen)
        expect(motion.element(vpKey('dana'))).toBeUndefined()
        motion.register(vpKey('dana'), onscreen)
        expect(motion.element(vpKey('dana'))).toBe(onscreen)
        expect(motion.centre(vpKey('dana'))).toEqual({ x: 115, y: 20 })
        unregister()
        expect(motion.held(vpKey('dana'))).toBe(onscreen)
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
        motion.register(vpKey('rhys'), element, () => new Rect(110, 60))
        expect(motion.centre(vpKey('rhys'))).toEqual({ x: 120, y: 60 })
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
