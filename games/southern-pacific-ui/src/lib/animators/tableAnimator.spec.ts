import { afterEach, describe, expect, it, vi } from 'vitest'
import { AnimationContext, type GameStateChangeListener } from '@tabletop/frontend-components'
import {
    ActionType,
    MachineState,
    RAILROAD_ORDER,
    RailroadId,
    SP_MAP
} from '@tabletop/southern-pacific'
import {
    OPENING,
    act,
    edited,
    firstRound,
    mktBuilding,
    operateAt,
    playInitialAuction,
    startTable
} from '$lib/testing/sessionHarness.js'
import { LAYS_TRACK, isOver, lastAction, tableWhere } from '$lib/testing/scriptedSeats.js'
import { lastStepOf, stepOf, type TransitionStep } from '$lib/testing/transitionSteps.js'
import { BOARD, CUBE_SIZE, linkMidpoint } from '$lib/utils/boardLayout.js'
import { rankingOf } from '$lib/utils/ranking.js'
import {
    BOARD_FRAME_KEY,
    BOARD_KEY,
    CERTIFICATE_KEY,
    TableMotion,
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
    type Box,
    type MotionTarget,
    type State
} from './motion.svelte.js'
import { bullCardOf, valueChanges } from './plan.js'
import {
    BID,
    CARD,
    COUNT,
    DIVIDEND,
    DROP,
    END,
    FLIP,
    QUICK,
    SALE,
    SHARE,
    tableAnimator
} from './tableAnimator.js'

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

// Where the table puts its pieces in these specs: the map at one pixel a map unit from the
// layer's corner, the action row over it, the railroad cards in a column to its right, the status
// block and Players tab beyond them.
const CARD_LEFT = 2000
const STATUS_TOP = 40
const PLAYERS_LEFT = 2600
const MAP_TOP = 200

/**
 * The table drawn for a state: the layer, the map with every link's box and city's disc, the
 * action row and certificate, a card per railroad with its President's chip, a token per seat,
 * and each seat's chip, cash and Players card (with the Bull Market card by every seat).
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
    put(BOARD_KEY, { left: 0, top: MAP_TOP, width: BOARD.width, height: BOARD.height })
    put(BOARD_FRAME_KEY, { left: 0, top: MAP_TOP, width: BOARD.width, height: BOARD.height })
    put(CERTIFICATE_KEY, { left: 10, top: 30, width: 118, height: 70 })
    for (const link of SP_MAP.links) {
        const middle = linkMidpoint(link.id)
        put(linkBoxKey(link.id), {
            left: middle.x - BOARD.x - CUBE_SIZE / 2,
            top: MAP_TOP + middle.y - BOARD.y - CUBE_SIZE / 2,
            width: CUBE_SIZE,
            height: CUBE_SIZE
        })
    }
    for (const city of SP_MAP.cities) {
        put(cityDiscKey(city.id), {
            left: city.x - BOARD.x - 12,
            top: MAP_TOP + city.y - BOARD.y - 12,
            width: 24,
            height: 24
        })
    }
    RAILROAD_ORDER.forEach((railroadId, index) => {
        put(railroadCardKey(railroadId), {
            left: CARD_LEFT,
            top: 200 + index * 100,
            width: 260,
            height: 90
        })
        put(presidentKey(railroadId), {
            left: CARD_LEFT + 230,
            top: 204 + index * 100,
            width: 18,
            height: 18
        })
    })
    state.turnManager.turnOrder.forEach((playerId, index) => {
        put(statusSeatKey(playerId), {
            left: CARD_LEFT + index * 40,
            top: STATUS_TOP,
            width: 24,
            height: 24
        })
        put(cashKey(playerId), {
            left: PLAYERS_LEFT + 200,
            top: 100 + index * 90,
            width: 40,
            height: 20
        })
        put(playerCardKey(playerId), {
            left: PLAYERS_LEFT,
            top: 80 + index * 90,
            width: 280,
            height: 80
        })
        put(bullCardKey(playerId), {
            left: PLAYERS_LEFT + 120,
            top: 90 + index * 90,
            width: 18,
            height: 13
        })
        put(tokenKey(playerId), { left: 400 + index * 90, top: 60, width: 80, height: 30 })
        put(tokenChipKey(playerId), { left: 400 + index * 90, top: 61, width: 28, height: 28 })
    })
    return { motion, elements }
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

function centre({ elements }: Drawn, key: string): { x: number; y: number } {
    const rect = elements.get(key)?.rect
    if (!rect) throw Error(`Nothing drawn for ${key}`)
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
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

function at(animationContext: AnimationContext, time: number) {
    animationContext.actionTimeline.time(time)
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

function flyerTranslate(element: FakeElement): { x: number; y: number } {
    const match = /^translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(
        element.props.get('transform') ?? ''
    )
    return match ? { x: Number(match[1]), y: Number(match[2]) } : { x: NaN, y: NaN }
}

// The MKT, Ann's railroad, builds Acme–Plainview.
function buildStep(): TransitionStep {
    const before = mktBuilding()
    return stepOf(
        before,
        act(before, {
            type: ActionType.BuildTrack,
            railroadId: RailroadId.MKT,
            linkId: 'acme~plainview'
        }),
        ActionType.BuildTrack
    )
}

// The MKT buys McAlester–Paris from the MP: Ann offers $7 and Rhys accepts.
function saleStep(): TransitionStep {
    const before = act(mktBuilding(), {
        type: ActionType.OfferPurchase,
        railroadId: RailroadId.MKT,
        linkId: 'mcalester~paris',
        price: 7
    })
    return stepOf(
        before,
        act(before, { type: ActionType.AcceptOffer, playerId: 'rhys' }),
        ActionType.AcceptOffer
    )
}

// Tovah wins the SP's President's share.
function awardStep(): TransitionStep {
    const before = startTable(4)
    return stepOf(
        before,
        playInitialAuction(before, OPENING[0] ?? OPENING[1]),
        ActionType.AwardShare
    )
}

// The MKT pays $2 a share: Ann holds two, Dana and Tovah one each.
function dividendStep(): TransitionStep {
    const before = edited(firstRound(), (state) => {
        const mkt = state.railroad(RailroadId.MKT)
        mkt.owners.push('dana', 'tovah', 'ann')
        mkt.treasury = 9
        operateAt(state, RailroadId.MKT, MachineState.PayingDividends)
    })
    return stepOf(
        before,
        act(before, { type: ActionType.PayDividends, railroadId: RailroadId.MKT, perShare: 2 }),
        ActionType.PayDividends
    )
}

describe('the table animator: the map', () => {
    it('drops a built cube into its link box: drawn ahead of the state, from above and unseen, landing in its box', async () => {
        const step = buildStep()
        const table = drawn(step.from)
        const animationContext = await play(tableAnimator(table.motion), step)
        expect(table.motion.mapState(step.from)).toBe(step.to)
        const box = get(table, linkBoxKey('acme~plainview'))
        expect(box.props.get('transform')).toBe(`translate(0px, ${-DROP.height}px)`)
        expect(box.props.get('opacity')).toBe('0')
        playThrough(animationContext)
        expect(box.props.get('transform')).toBe('translate(0px, 0px)')
        expect(box.props.get('opacity')).toBe('1')
        table.motion.settle()
        expect(box.props.size).toBe(0)
        expect(table.motion.mapState(step.from)).toBe(step.from)
    })

    it('turns each city disc whose value changes edge-on to face, once the cube has landed', async () => {
        const step = buildStep()
        const table = drawn(step.from)
        const animationContext = await play(tableAnimator(table.motion), step)
        const plainview = get(table, cityDiscKey('plainview'))
        const landed = DROP.fall + DROP.settle
        at(animationContext, landed)
        expect(plainview.props.get('transform')).toBe('scale(0, 1)')
        at(animationContext, landed + FLIP.turn)
        expect(plainview.props.get('transform')).toBe('scale(1, 1)')
        // A city whose value stays is left alone.
        expect(get(table, cityDiscKey('acme')).props.size).toBe(0)
    })

    it('counts the income a build changes to its new figure once the cube has landed', async () => {
        const step = buildStep()
        const table = drawn(step.from)
        const animationContext = await play(tableAnimator(table.motion), step)
        const before = step.from.income(RailroadId.MKT)
        const after = step.to.income(RailroadId.MKT)
        expect(after).toBeGreaterThan(before)
        at(animationContext, DROP.fall + DROP.settle - 0.01)
        expect(table.motion.shown(incomeKey(RailroadId.MKT), before)).toBe(before)
        at(animationContext, DROP.fall + DROP.settle + COUNT.time)
        expect(table.motion.shown(incomeKey(RailroadId.MKT), before)).toBe(after)
    })

    it('lifts the seller’s cube off a sold link toward the seller’s card, then drops the buyer’s, and counts both incomes', async () => {
        const step = saleStep()
        const table = drawn(step.from)
        drawFlyers(table, ['sold:mcalester~paris'])
        const animationContext = await play(tableAnimator(table.motion), step)
        const [flyer] = table.motion.flyers
        const middle = linkMidpoint('mcalester~paris')
        expect(flyer).toEqual({
            key: 'sold:mcalester~paris',
            kind: 'cube',
            railroadId: RailroadId.MP,
            size: CUBE_SIZE,
            at: { x: middle.x - BOARD.x, y: MAP_TOP + middle.y - BOARD.y }
        })
        const buyer = get(table, linkBoxKey('mcalester~paris'))
        at(animationContext, SALE.lift)
        expect(flyerTranslate(get(table, 'sold:mcalester~paris'))).toEqual(
            centre(table, railroadCardKey(RailroadId.MP))
        )
        expect(get(table, 'sold:mcalester~paris').props.get('opacity')).toBe('0')
        expect(buyer.props.get('opacity')).toBe('0')
        playThrough(animationContext)
        expect(buyer.props.get('transform')).toBe('translate(0px, 0px)')
        expect(table.motion.shown(incomeKey(RailroadId.MP), 8)).toBe(5)
        expect(table.motion.shown(incomeKey(RailroadId.MKT), 8)).toBe(11)
    })

    it('moves every drawing of a sold link’s box and of a changed disc, as the sale halo draws them again over the map', async () => {
        const step = saleStep()
        const table = drawn(step.from)
        drawFlyers(table, ['sold:mcalester~paris'])
        const [change] = valueChanges(step.from, step.to)
        expect(change).toBeDefined()
        const box = get(table, linkBoxKey('mcalester~paris'))
        const disc = get(table, cityDiscKey(change.cityId))
        const boxCopy = new FakeElement(box.rect)
        const discCopy = new FakeElement(disc.rect)
        table.motion.register(linkBoxKey('mcalester~paris'), boxCopy)
        table.motion.register(cityDiscKey(change.cityId), discCopy)
        const animationContext = await play(tableAnimator(table.motion), step)
        for (const drawing of [box, boxCopy]) expect(drawing.props.get('opacity')).toBe('0')
        for (const drawing of [disc, discCopy]) {
            expect(drawing.props.get('transform')).toBe('scale(0, 1)')
        }
        playThrough(animationContext)
        expect(boxCopy.props.get('transform')).toBe('translate(0px, 0px)')
        expect(boxCopy.props.get('opacity')).toBe('1')
        expect(discCopy.props.get('transform')).toBe('scale(1, 1)')
        table.motion.settle()
        expect(boxCopy.props.size).toBe(0)
        expect(discCopy.props.size).toBe(0)
    })

    it('pops a cube in within 200 ms without an action, and moves nothing else', async () => {
        const step = buildStep()
        const table = drawn(step.from)
        const animationContext = await play(tableAnimator(table.motion), {
            from: step.from,
            to: step.to
        })
        expect(animationContext.actionTimeline.duration()).toBeLessThanOrEqual(0.2)
        expect(animationContext.actionTimeline.duration()).toBeCloseTo(QUICK.pop)
        const box = get(table, linkBoxKey('acme~plainview'))
        expect(box.props.get('transform')).toBe('scale(0)')
        playThrough(animationContext)
        expect(box.props.get('transform')).toBe('scale(1)')
        expect(get(table, cityDiscKey('plainview')).props.size).toBe(0)
        expect(table.motion.flyers).toEqual([])
    })
})

describe('the table animator: shares and auctions', () => {
    it('slides a won share from the certificate to the buyer’s Players card, then swaps the new President’s chip in', async () => {
        const step = awardStep()
        const table = drawn(step.from)
        drawFlyers(table, ['share:SP', 'new-president:SP'])
        const animationContext = await play(tableAnimator(table.motion), step, 'other-action')
        expect(table.motion.flyers.map((flyer) => flyer.kind)).toEqual(['share', 'chip'])
        const [share, chip] = table.motion.flyers
        expect(share).toMatchObject({ railroadId: RailroadId.SP, president: true })
        expect(share?.at).toEqual(centre(table, CERTIFICATE_KEY))
        expect(chip).toMatchObject({
            playerId: 'tovah',
            at: centre(table, presidentKey(RailroadId.SP))
        })
        at(animationContext, SHARE.slide)
        expect(flyerTranslate(get(table, 'share:SP'))).toEqual(
            centre(table, playerCardKey('tovah'))
        )
        // The old mark goes, then the new chip pops in where it was.
        at(animationContext, SHARE.slide + SHARE.out)
        expect(get(table, presidentKey(RailroadId.SP)).props.get('transform')).toBe('scale(0)')
        playThrough(animationContext)
        expect(get(table, 'new-president:SP').props.get('transform')).toContain('scale(1)')
    })

    it('slides a won share from the certificate to the buyer’s status chip where the Players card is not seen', async () => {
        const step = awardStep()
        const table = drawn(step.from)
        get(table, playerCardKey('tovah')).rect = { left: 5000, top: 0, width: 280, height: 80 }
        drawFlyers(table, ['share:SP', 'new-president:SP'])
        const animationContext = await play(tableAnimator(table.motion), step, 'other-action')
        expect(table.motion.flyers[0]?.at).toEqual(centre(table, CERTIFICATE_KEY))
        at(animationContext, SHARE.slide)
        expect(flyerTranslate(get(table, 'share:SP'))).toEqual(
            centre(table, statusSeatKey('tovah'))
        )
    })

    it('makes no share flyer where the certificate is not seen (a phone), and still swaps the new President’s chip in at once', async () => {
        const step = awardStep()
        const table = drawn(step.from)
        get(table, CERTIFICATE_KEY).rect = { left: 0, top: 0, width: 0, height: 0 }
        drawFlyers(table, ['new-president:SP'])
        const animationContext = await play(tableAnimator(table.motion), step, 'other-action')
        expect(table.motion.flyers.map((flyer) => flyer.kind)).toEqual(['chip'])
        expect(table.motion.flyers[0]).toMatchObject({
            key: 'new-president:SP',
            playerId: 'tovah',
            at: centre(table, presidentKey(RailroadId.SP))
        })
        // With no slide to wait for, the old mark goes first and the new chip pops in after it.
        expect(animationContext.actionTimeline.duration()).toBeCloseTo(SHARE.out + SHARE.pop)
        at(animationContext, SHARE.out)
        expect(get(table, presidentKey(RailroadId.SP)).props.get('transform')).toBe('scale(0)')
        playThrough(animationContext)
        expect(get(table, 'new-president:SP').props.get('transform')).toContain('scale(1)')
    })

    it('pops a bid on its token, which shows the bid ahead of the state', async () => {
        const before = startTable(4)
        const step = stepOf(
            before,
            act(before, { type: ActionType.PlaceBid, amount: 3 }),
            ActionType.PlaceBid
        )
        const table = drawn(step.from)
        const animationContext = await play(tableAnimator(table.motion), step, 'other-action')
        expect(table.motion.auctionState(step.from)).toBe(step.to)
        at(animationContext, BID.pop / 2)
        expect(get(table, tokenKey('dana')).props.get('transform')).toBe(`scale(${BID.swell})`)
        playThrough(animationContext)
        expect(get(table, tokenKey('dana')).props.get('transform')).toBe('scale(1)')
        expect(get(table, tokenKey('rhys')).props.size).toBe(0)
    })

    it('fades a passed token’s colour off the grey the token shows ahead of the state', async () => {
        const opened = act(startTable(4), { type: ActionType.PlaceBid, amount: 3 })
        const step = stepOf(opened, act(opened, { type: ActionType.PassBid }), ActionType.PassBid)
        const table = drawn(step.from)
        drawFlyers(table, ['passed:rhys'])
        const animationContext = await play(tableAnimator(table.motion), step, 'other-action')
        expect(table.motion.auctionState(step.from)).toBe(step.to)
        expect(table.motion.flyers).toEqual([
            {
                key: 'passed:rhys',
                kind: 'chip',
                playerId: 'rhys',
                size: 28,
                at: centre(table, tokenChipKey('rhys'))
            }
        ])
        expect(get(table, 'passed:rhys').props.get('opacity')).toBe('1')
        at(animationContext, BID.fade)
        expect(get(table, 'passed:rhys').props.get('opacity')).toBe('0')
    })

    it('keeps the tokens of the auction a share’s award closes, and shows no other auction ahead', async () => {
        const step = awardStep()
        const table = drawn(step.from)
        drawFlyers(table, ['share:SP', 'new-president:SP'])
        await play(tableAnimator(table.motion), step, 'other-action')
        expect(step.to.auction).toBeUndefined()
        expect(table.motion.auctionState(step.from)).toBe(step.from)
    })
})

describe('the table animator: cash', () => {
    it('sends each dividend from the railroad’s card to the holder’s cash, which counts up as it lands', async () => {
        const step = dividendStep()
        const table = drawn(step.from)
        const keys = ['dividend:ann', 'dividend:dana', 'dividend:tovah']
        drawFlyers(table, keys)
        const animationContext = await play(tableAnimator(table.motion), step, 'other-action')
        expect(
            table.motion.flyers
                .map((flyer) => (flyer.kind === 'figure' ? `${flyer.key} ${flyer.text}` : ''))
                .toSorted()
        ).toEqual(['dividend:ann +$4', 'dividend:dana +$2', 'dividend:tovah +$2'])
        for (const flyer of table.motion.flyers) {
            expect(flyer.at).toEqual(centre(table, railroadCardKey(RailroadId.MKT)))
        }
        const lands = DIVIDEND.rise + DIVIDEND.fly
        at(animationContext, lands)
        const [first] = table.motion.flyers
        const firstId = first?.key.replace('dividend:', '') ?? ''
        expect(flyerTranslate(get(table, first?.key ?? ''))).toEqual(
            centre(table, cashKey(firstId))
        )
        playThrough(animationContext)
        for (const player of step.to.players) {
            const was = step.from.getPlayerState(player.playerId).cash
            expect(table.motion.shown(cashKey(player.playerId), was)).toBe(player.cash)
        }
    })

    it('slides the Bull Market card from its former holder to the new one, hiding the old mark', async () => {
        const table = tableWhere(
            (played) => bullCardOf(lastAction(played))?.formerHolderId !== undefined,
            LAYS_TRACK
        )
        const step = lastStepOf(table, ActionType.AwardBullMarketCard)
        const passing = bullCardOf(step.action)
        const former = passing?.formerHolderId ?? ''
        const holder = passing?.holderId ?? ''
        const drawnTable = drawn(step.from)
        drawFlyers(drawnTable, ['bull-card'])
        const animationContext = await play(tableAnimator(drawnTable.motion), step, 'other-action')
        expect(drawnTable.motion.flyers).toEqual([
            { key: 'bull-card', kind: 'card', at: centre(drawnTable, bullCardKey(former)) }
        ])
        expect(get(drawnTable, bullCardKey(former)).props.get('opacity')).toBe('0')
        at(animationContext, CARD.slide)
        expect(flyerTranslate(get(drawnTable, 'bull-card'))).toEqual(
            centre(drawnTable, statusSeatKey(holder))
        )
        drawnTable.motion.settle()
        expect(get(drawnTable, bullCardKey(former)).props.size).toBe(0)
    })

    it('shows the ranking ahead of the state and counts each seat’s cash up from nothing, the last place first', async () => {
        const table = tableWhere(isOver, LAYS_TRACK)
        const step = lastStepOf(table, ActionType.EndGame)
        const drawnTable = drawn(step.from)
        const animationContext = await play(tableAnimator(drawnTable.motion), step, 'other-action')
        expect(drawnTable.motion.endState(step.from)).toBe(step.to)
        const ranking = rankingOf(step.to)
        const last = ranking.at(-1)
        const first = ranking[0]
        if (!last || !first) throw Error('No ranking')
        for (const seat of ranking) {
            expect(drawnTable.motion.shown(endCashKey(seat.playerId), seat.cash)).toBe(0)
        }
        at(animationContext, END.count)
        expect(drawnTable.motion.shown(endCashKey(last.playerId), -1)).toBe(last.cash)
        expect(drawnTable.motion.shown(endCashKey(first.playerId), -1)).toBeLessThan(first.cash)
        playThrough(animationContext)
        for (const seat of ranking) {
            expect(drawnTable.motion.shown(endCashKey(seat.playerId), -1)).toBe(seat.cash)
        }
        drawnTable.motion.settle()
        expect(drawnTable.motion.endState(step.from)).toBe(step.from)
    })
})

describe('the table animator: reduced motion, no table, and a new state', () => {
    it('makes every change at once with reduced motion, even with an action', async () => {
        reduceMotion()
        const step = buildStep()
        const table = drawn(step.from)
        const animationContext = await play(tableAnimator(table.motion), step)
        expect(animationContext.actionTimeline.duration()).toBe(0)
        expect(table.motion.flyers).toEqual([])
        expect(table.motion.mapState(step.from)).toBe(step.from)
        expect(get(table, linkBoxKey('acme~plainview')).props.size).toBe(0)
    })

    it('moves nothing while no table is drawn', async () => {
        const step = saleStep()
        const table = drawn(step.from)
        table.motion.setLayer(undefined)
        const animationContext = await play(tableAnimator(table.motion), step)
        expect(animationContext.actionTimeline.duration()).toBe(0)
        expect(table.motion.flyers).toEqual([])
        expect(table.motion.mapState(step.from)).toBe(step.from)
    })

    it('ends a playing step at once when a newer state of the live game arrives, and moves nothing more until it is shown', async () => {
        let live = 10
        const step = dividendStep()
        const table = drawn(step.from, () => live)
        drawFlyers(table, ['dividend:ann', 'dividend:dana', 'dividend:tovah'])
        const listener = tableAnimator(table.motion)
        const animationContext = await play(listener, step, 'other-action')
        expect(table.motion.flyers.length).toBe(3)
        animationContext.actionTimeline.paused(false)
        const started = performance.now()
        const playing = animationContext.play()
        await new Promise((resolve) => setTimeout(resolve, 30))
        live = 11
        await playing
        expect(performance.now() - started).toBeLessThan(1000)
        expect(table.motion.interrupted).toBe(true)
        expect(table.motion.flyers).toEqual([])
        expect([...get(table, 'dividend:ann').props.keys()]).toEqual([])

        // The rest of the change moves nothing; the next state shown moves again.
        const build = buildStep()
        const rest = await play(listener, build, 'other-action')
        expect(rest.actionTimeline.duration()).toBe(0)
        table.motion.settle()
        const next = await play(listener, build, 'other-action')
        expect(next.actionTimeline.duration()).toBeGreaterThan(0)
    })

    it('a newer state already waiting when a step begins leaves the step still', async () => {
        let live = 10
        const step = buildStep()
        const table = drawn(step.from, () => live)
        const listener = tableAnimator(table.motion)
        await play(listener, dividendStep(), 'other-action')
        live = 11
        const later = await play(listener, step, 'other-action')
        expect(later.actionTimeline.duration()).toBe(0)
        expect(table.motion.interrupted).toBe(true)
    })

    it('history replay is not ended by the live game moving on', async () => {
        let live = 10
        const step = buildStep()
        const table = drawn(step.from, () => live)
        const listener = tableAnimator(table.motion)
        await play(listener, dividendStep(), 'history')
        live = 11
        const later = await play(listener, step, 'history')
        expect(later.actionTimeline.duration()).toBeGreaterThan(0)
        expect(table.motion.interrupted).toBe(false)
    })

    it('keeps the map shown ahead when the motion is ended, for the state about to draw it', async () => {
        const step = buildStep()
        const table = drawn(step.from)
        const animationContext = await play(tableAnimator(table.motion), step)
        table.motion.interrupt()
        expect(animationContext.actionTimeline.duration()).toBe(0)
        expect(get(table, linkBoxKey('acme~plainview')).props.size).toBe(0)
        expect(table.motion.mapState(step.from)).toBe(step.to)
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

describe('the plan’s timings', () => {
    it('keeps each motion short: a dividend lands within a second, a fallback within 200 ms', () => {
        expect(DIVIDEND.rise + DIVIDEND.fly + DIVIDEND.fade).toBeLessThan(1)
        expect(QUICK.pop).toBeLessThanOrEqual(0.2)
        expect(SALE.lift + DROP.fall + COUNT.time).toBeLessThan(1.2)
    })
})
