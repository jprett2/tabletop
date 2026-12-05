import { gsap } from 'gsap'
import type { AnimationContext, GameStateChangeListener } from '@tabletop/frontend-components'
import type {
    HydratedColoradoMidlandGameState,
    RailroadId,
    Track
} from '@tabletop/colorado-midland'

export type State = HydratedColoradoMidlandGameState
export type Step = Parameters<GameStateChangeListener<State>>[0]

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
 * change plays. Each flyer is drawn centred on its spot: a figure ("+1", "+13"), the Locomotive,
 * or a claim on its way to the Mine Track.
 */
export type Flyer =
    | { key: string; kind: 'figure'; text: string; at: Spot }
    | { key: string; kind: 'locomotive'; at: Spot }
    | { key: string; kind: 'claim'; playerId: string; text: string; at: Spot }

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
 * once a newer state or an Undo has ended the motion.
 */
export type MotionMode = 'cinematic' | 'quick' | 'still'

export function vpKey(playerId: string): string {
    return `vp:${playerId}`
}

export function cubeKey(hexId: string, railroadId: RailroadId): string {
    return `cube:${hexId}:${railroadId}`
}

export function mineRowKey(position: number): string {
    return `mine-row:${position}`
}

export function mineScoreKey(position: number): string {
    return `mine-score:${position}`
}

export function claimChoiceKey(districtId: string): string {
    return `claim:${districtId}`
}

export function locomotiveKey(playerId: string): string {
    return `locomotive:${playerId}`
}

export function seatNameKey(playerId: string): string {
    return `seat-name:${playerId}`
}

export function statusSeatKey(playerId: string): string {
    return `status-seat:${playerId}`
}

export function railroadCardKey(railroadId: RailroadId): string {
    return `railroad-card:${railroadId}`
}

export const BOARD_KEY = 'board'
export const BOARD_FRAME_KEY = 'board-frame'
export const ACTION_ROW_KEY = 'action-row'

type Piece = { element: MotionTarget; box: () => Box }

/**
 * The table's motion: the state-change animators write presence here (flyers, the cubes and VP
 * shown ahead of the state) and tween the table's own elements; the components read it. Every
 * piece of it describes the change under way, so it all goes when the new state is shown, and
 * the motion ends at once when a newer state arrives or an Undo is pressed.
 */
export class TableMotion {
    flyers: readonly Flyer[] = $state.raw([])
    /** The track of the step under way, shown before the state reaches it (Pattern C). */
    private trackAhead: Track | undefined = $state.raw(undefined)
    /** Figures that have counted ahead of the shown state (Pattern D). */
    private values: ReadonlyMap<string, number> = $state.raw(new Map())

    /** Set when the motion was ended, until the next state is shown: later steps move nothing. */
    interrupted = false

    private readonly pieces = new Map<string, Piece[]>()
    /** The motion layer while the table is drawn; nothing moves without it. */
    private layer: Piece | undefined
    private readonly contexts = new Set<AnimationContext>()
    /** Inline styles the animators wrote on the table's own elements, to put back. */
    private readonly written = new Map<MotionTarget, Map<string, string>>()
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

    /** The first element under the key, seen or not: a flyer, or a cube inside the map. */
    held(key: string): MotionTarget | undefined {
        return this.pieces.get(key)?.[0]?.element
    }

    /** The first element under the key the player can see, if any. */
    element(key: string): MotionTarget | undefined {
        return this.visible(key)?.element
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

    /** Whether a spot on the motion layer lies inside the key's visible element. */
    within(key: string, spot: Spot): boolean {
        const box = this.box(key)
        return (
            box !== undefined &&
            spot.x >= box.left &&
            spot.x <= box.left + box.width &&
            spot.y >= box.top &&
            spot.y <= box.top + box.height
        )
    }

    /** A point of the board, given in map units, on the motion layer. */
    boardSpot(point: Spot, boardWidth: number): Spot | undefined {
        const board = this.box(BOARD_KEY)
        if (!board) return undefined
        const scale = board.width / boardWidth
        return { x: board.left + point.x * scale, y: board.top + point.y * scale }
    }

    /**
     * Pattern A: writes an inline style on an element, remembering what it was. Each goes back
     * when the new state is shown, which draws the element where the motion left it.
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
     * tweens, the steps after it move nothing, and the layer empties. The cubes shown ahead stay,
     * as the state about to be shown draws them.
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
    }

    /** A new state is shown: it draws everything the motion was showing ahead of it. */
    settle() {
        this.interrupted = false
        this.watched = undefined
        this.restore()
        if (this.flyers.length > 0) this.flyers = []
        if (this.values.size > 0) this.values = new Map()
        if (this.trackAhead) this.trackAhead = undefined
    }

    private restore() {
        for (const [element, properties] of this.written) {
            for (const [property, value] of properties) {
                if (value === '') element.style.removeProperty(property)
                else element.style.setProperty(property, value)
            }
        }
        this.written.clear()
    }
}
