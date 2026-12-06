import { tick } from 'svelte'
import type { AnimationContext, GameStateChangeListener } from '@tabletop/frontend-components'
import { RULE_TABLES } from '@tabletop/iberian-railways'
import {
    cubeKey,
    incomeKey,
    loansKey,
    type MotionTarget,
    type State,
    type Step,
    type TableMotion
} from './motion.svelte.js'
import {
    countSteps,
    cubeChanges,
    incomeChanges,
    loanChanges,
    type CubePlace,
    type FigureChange
} from './plan.js'

// Contract, Animation. Seconds, from the start of the step's action timeline; distances in pixels
// of the board as drawn.

/** A step without an action (Undo, history stepped through as states) stays within 200 ms. */
export const QUICK = { pop: 0.15 }
/** Each built cube drops into its hex from above, in the order placed. */
export const DROP = { height: 20, fall: 0.32, stagger: 0.12 }
/** An income figure counts up; taken loans tick up. */
export const COUNT = { time: 0.4 }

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

/**
 * Contract, Animation: the cubes a committed build places drop into their hexes, and the income
 * and loans it changes count to their new figures, through the platform's state-change animator,
 * from the step's states. With reduced motion, with no table drawn and once a newer state has
 * ended the motion every change is instant; without an action (Undo, history stepped through as
 * states) only the cubes pop, within 200 ms. Nothing else moves.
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
        for (const change of incomeChanges(from, to)) {
            countFigure(motion, animationContext, incomeKey(change.playerId), change, landed)
        }
        for (const change of loanChanges(from, to)) {
            countFigure(motion, animationContext, loansKey(change.playerId), change, landed)
        }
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

function countFigure(
    motion: TableMotion,
    context: AnimationContext,
    key: string,
    change: FigureChange,
    position: number
) {
    countAt(motion, context, key, { ...change, position })
}

/** The interest due at so many loans, for a loans figure counted ahead of the state. */
export function interestAt(loans: number): number {
    return RULE_TABLES.interestByLoans[Math.min(loans, RULE_TABLES.maxLoans)] ?? 0
}
