import { gsap } from 'gsap'
import type { AnimationContext, GameStateChangeListener } from '@tabletop/frontend-components'
import type { Point } from '@tabletop/common'
import type {
    BalkanRailwaysGameState,
    CardId,
    HexId,
    HydratedBalkanRailwaysGameState,
    Railway
} from '@tabletop/balkan-railways'

export type State = HydratedBalkanRailwaysGameState
export type Step = Parameters<GameStateChangeListener<State>>[0]

type Track = BalkanRailwaysGameState['track']
type Cards = BalkanRailwaysGameState['cards']

/** A box on screen, as `getBoundingClientRect` gives it. */
export type Box = { left: number; top: number; width: number; height: number }

/** A point on the motion layer, in its own pixels. */
export type Spot = { x: number; y: number }

/** The inline style the animators write on. */
export type MotionStyle = {
    getPropertyValue(property: string): string
    setProperty(property: string, value: string): void
    removeProperty(property: string): string
}

/** What the animators move: one of the table's own elements or a flyer's wrapper. */
export type MotionTarget = { style: MotionStyle; getBoundingClientRect(): Box }

/**
 * Contract, Animation transients: what the motion layer draws over the table while a state
 * change plays, each centred on its spot: a figure ("+$5") on its way to an owner's income.
 */
export type Flyer = { key: string; text: string; at: Spot }

/** Players who ask for less motion see every change at once. */
export function prefersReducedMotion(): boolean {
    return (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
}

/**
 * How a step moves: `cinematic` with the action that caused it, `quick` without one (Undo,
 * history stepped through as states), and `still` with reduced motion, with no table drawn, or
 * once a newer state has ended the motion.
 */
export type MotionMode = 'cinematic' | 'quick' | 'still'

export function cubeKey(hexId: HexId, playerId: string): string {
    return `cube:${hexId}|${playerId}`
}

export function locomotiveKey(playerId: string): string {
    return `locomotive:${playerId}`
}

export function incomeKey(playerId: string): string {
    return `income:${playerId}`
}

export function loansKey(playerId: string): string {
    return `loans:${playerId}`
}

export function playerKey(playerId: string): string {
    return `player:${playerId}`
}

export function cardKey(cardId: CardId): string {
    return `card:${cardId}`
}

export function routeLightKey(index: number): string {
    return `route-light:${index}`
}

export const BOARD_KEY = 'board'
export const LIMIT_KEY = 'build-limit'

type Piece = { element: MotionTarget; box: () => Box }

/**
 * The table's motion: the state-change animator writes presence here (flyers, the cubes, cards
 * and route shown ahead of the state, the figures counted ahead of it) and tweens the table's own
 * elements; the components read it. Every piece of it describes the change under way, so it all
 * goes when the new state is shown, and the motion ends at once when a newer state arrives.
 */
export class TableMotion {
    flyers: readonly Flyer[] = $state.raw([])
    /** The track of the step under way, shown before the state reaches it. */
    private trackAhead: Track | undefined = $state.raw(undefined)
    /** The cards of the step under way, shown from a flip's midpoint. */
    private cardsAhead: Cards | undefined = $state.raw(undefined)
    /** The Orient Express route lighting up, railway by railway, while its claim plays. */
    routeLight: readonly Railway[] | undefined = $state.raw(undefined)
    /** Figures that have counted ahead of the shown state. */
    private values: ReadonlyMap<string, number> = $state.raw(new Map())

    /** Set when the motion was ended, until the next state is shown: later steps move nothing. */
    interrupted = false

    private readonly pieces = new Map<string, Piece[]>()
    /** The motion layer while the table is drawn; nothing moves without it. */
    private layer: Piece | undefined
    private readonly contexts = new Set<AnimationContext>()
    /** Inline styles the animators wrote on the table's own elements, to put back. */
    private readonly written = new Map<MotionTarget, Map<string, string>>()
    /** How far each map piece has slid from where the shown state draws it, in map units. */
    private readonly offsets = new Map<string, Point>()
    /** The live game's action count when the change under way began. */
    private watched: number | undefined

    /** `live` reads the live game's action count: a newer one ends the motion. */
    constructor(private readonly live: () => number = () => 0) {}

    /** How the step moves; a step of a change a newer state has overtaken moves nothing. */
    begin(step: Pick<Step, 'kind' | 'action'>): MotionMode {
        if (!this.layer || this.interrupted) return 'still'
        if (step.kind !== 'history') {
            if (this.watched === undefined) {
                this.watched = this.live()
            } else if (this.overtaken()) {
                this.interrupt()
                return 'still'
            }
        }
        if (prefersReducedMotion()) return 'still'
        return step.action ? 'cinematic' : 'quick'
    }

    private overtaken(): boolean {
        return this.watched !== undefined && this.live() !== this.watched
    }

    /** The track the map draws: the step's own while one plays ahead of the shown state. */
    track(shown: Track): Track {
        return this.trackAhead ?? shown
    }

    showTrack(track: Track) {
        this.trackAhead = track
    }

    /** The cards the panels draw: the step's own once a flip has turned them. */
    cards(shown: Cards): Cards {
        return this.cardsAhead ?? shown
    }

    showCards(cards: Cards) {
        this.cardsAhead = cards
    }

    lightRoute(railways: readonly Railway[]) {
        this.routeLight = railways
    }

    /** A figure as the table shows it: counted ahead of the shown state while a change plays. */
    shown(key: string, actual: number): number {
        return this.values.get(key) ?? actual
    }

    tick(key: string, value: number) {
        this.values = new Map(this.values).set(key, value)
    }

    show(flyers: readonly Flyer[]) {
        const keys = new Set(flyers.map((flyer) => flyer.key))
        this.flyers = [...this.flyers.filter((flyer) => !keys.has(flyer.key)), ...flyers]
    }

    /**
     * An attachment that keeps an element under its key while it is drawn; `box` measures it
     * where the board's CSS zoom hides it from `getBoundingClientRect`.
     */
    target(key: string, box?: (element: Element) => Box) {
        return (element: Element & MotionTarget) => {
            const piece: Piece = {
                element,
                box: box ? () => box(element) : () => element.getBoundingClientRect()
            }
            this.add(key, piece)
            return () => this.drop(key, piece)
        }
    }

    /** Keeps a piece under its key; the returned call lets it go. */
    register(
        key: string,
        element: MotionTarget,
        box: () => Box = () => element.getBoundingClientRect()
    ) {
        const piece: Piece = { element, box }
        this.add(key, piece)
        return () => this.drop(key, piece)
    }

    private add(key: string, piece: Piece) {
        this.pieces.set(key, [...(this.pieces.get(key) ?? []), piece])
    }

    private drop(key: string, piece: Piece) {
        const left = (this.pieces.get(key) ?? []).filter((held) => held !== piece)
        if (left.length > 0) this.pieces.set(key, left)
        else this.pieces.delete(key)
    }

    /** An attachment for the motion layer: the table is drawn while it is. */
    readonly attachLayer = (element: Element & MotionTarget) => {
        const piece: Piece = { element, box: () => element.getBoundingClientRect() }
        this.layer = piece
        return () => {
            if (this.layer === piece) {
                this.interrupt()
                this.layer = undefined
            }
        }
    }

    /** Puts the motion layer in place, for a table drawn outside Svelte (specs). */
    setLayer(element: MotionTarget | undefined) {
        this.layer = element ? { element, box: () => element.getBoundingClientRect() } : undefined
    }

    /**
     * Every element under the key, seen or not: a piece of the map is drawn on each board on
     * show (and the margin panel once more in a phone's pane), and they all move together.
     */
    all(key: string): MotionTarget[] {
        return (this.pieces.get(key) ?? []).map((piece) => piece.element)
    }

    private visible(key: string): Piece | undefined {
        const layer = this.layer?.box()
        return (this.pieces.get(key) ?? []).find((piece) => {
            const box = piece.box()
            if (box.width <= 0 || box.height <= 0) return false
            if (!layer) return true
            return (
                box.left < layer.left + layer.width &&
                box.left + box.width > layer.left &&
                box.top < layer.top + layer.height &&
                box.top + box.height > layer.top
            )
        })
    }

    /** Where the key's visible element is, on the motion layer, if the player can see one. */
    box(key: string): Box | undefined {
        const piece = this.visible(key)
        if (!piece) return undefined
        // A DOMRect's sides are getters on its prototype, so they are read one by one.
        const { left, top, width, height } = piece.box()
        const layer = this.layer?.box() ?? { left: 0, top: 0, width: 0, height: 0 }
        return { left: left - layer.left, top: top - layer.top, width, height }
    }

    /** The centre of the key's visible element on the motion layer. */
    centre(key: string): Spot | undefined {
        const box = this.box(key)
        return box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : undefined
    }

    /** Whether a spot on the motion layer lies on the layer, which is the screen. */
    onScreen(spot: Spot): boolean {
        const layer = this.layer?.box()
        return (
            layer !== undefined &&
            spot.x >= 0 &&
            spot.y >= 0 &&
            spot.x <= layer.width &&
            spot.y <= layer.height
        )
    }

    /** A point of the board, given in map units, on the motion layer. */
    boardSpot(point: Point, boardWidth: number): Spot | undefined {
        const board = this.box(BOARD_KEY)
        if (!board) return undefined
        const scale = board.width / boardWidth
        return { x: board.left + point.x * scale, y: board.top + point.y * scale }
    }

    /** How far a map piece has slid from where the shown state draws it. */
    offset(key: string): Point {
        return this.offsets.get(key) ?? { x: 0, y: 0 }
    }

    setOffset(key: string, offset: Point) {
        this.offsets.set(key, offset)
    }

    /**
     * Writes an inline style on an element, remembering what it was. Each goes back when the new
     * state is shown, which draws the element where the motion left it.
     */
    write(element: MotionTarget | undefined, property: string, value: string) {
        if (!element) return
        let properties = this.written.get(element)
        if (!properties) {
            properties = new Map()
            this.written.set(element, properties)
        }
        if (!properties.has(property)) {
            properties.set(property, element.style.getPropertyValue(property))
        }
        element.style.setProperty(property, value)
    }

    /** Remembers a step's timelines until they have played, so the motion can be ended. */
    follow(animationContext: AnimationContext, kind: Step['kind']) {
        if (this.contexts.has(animationContext)) return
        this.contexts.add(animationContext)
        animationContext.afterAnimations(() => this.contexts.delete(animationContext))
        if (kind === 'history') return
        // A newer state of the live game ends the step at once.
        animationContext.actionTimeline.eventCallback('onUpdate', () => {
            if (this.overtaken()) queueMicrotask(() => this.interrupt())
        })
    }

    /**
     * Ends the motion at once: a step playing jumps to its end, one still being built loses its
     * tweens, the steps after it move nothing, and the layer empties. What is shown ahead stays,
     * as the state about to be shown draws it.
     */
    interrupt() {
        this.interrupted = true
        for (const animationContext of this.contexts) {
            const playing = animationContext.actionTimeline.parent
            if (playing && playing !== gsap.globalTimeline) {
                playing.progress(1)
            } else {
                animationContext.actionTimeline.clear()
                animationContext.finalTimeline.clear()
            }
        }
        this.contexts.clear()
        this.restore()
        if (this.flyers.length > 0) this.flyers = []
        if (this.values.size > 0) this.values = new Map()
        if (this.routeLight) this.routeLight = undefined
    }

    /** A new state is shown: it draws everything the motion was showing ahead of it. */
    settle() {
        this.interrupted = false
        this.watched = undefined
        this.restore()
        if (this.flyers.length > 0) this.flyers = []
        if (this.values.size > 0) this.values = new Map()
        if (this.trackAhead) this.trackAhead = undefined
        if (this.cardsAhead) this.cardsAhead = undefined
        if (this.routeLight) this.routeLight = undefined
    }

    private restore() {
        for (const [element, properties] of this.written) {
            for (const [property, value] of properties) {
                if (value === '') element.style.removeProperty(property)
                else element.style.setProperty(property, value)
            }
        }
        this.written.clear()
        this.offsets.clear()
    }
}
