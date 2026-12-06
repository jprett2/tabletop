import { mapHex } from '@tabletop/texas-pacific'
import type { BuildView, DecisionView } from '$lib/model/session.svelte.js'

// A Decision button's accessible name: its name and its marker's place, or at End.
export function decisionLabel(view: DecisionView): string {
    const place = view.marker === view.end ? 'at End' : `${view.marker} of ${view.end}`
    return `${view.decision}, ${place}`
}

// The build band's terms: the builds left, or what was built once none is left.
export function buildTerms(view: Pick<BuildView, 'buildsLeft' | 'built'>): string {
    if (view.buildsLeft === undefined) {
        return 'any builds'
    }
    if (view.buildsLeft > 0) {
        return view.buildsLeft === 1 ? '1 build left' : `${view.buildsLeft} builds left`
    }
    const last = view.built.at(-1)
    const name = last ? mapHex(last).name : undefined
    return name ? `built ${name}` : 'no builds left'
}

export function goWestLabel(perShare: number): string {
    return `Go West · $${perShare} a share`
}
