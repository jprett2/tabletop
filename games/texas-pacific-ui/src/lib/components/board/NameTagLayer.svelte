<script lang="ts">
    import { onDestroy } from 'svelte'
    import { MAP_HEXES, occupants, type HexId } from '@tabletop/texas-pacific'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { centerOf, hexPoints } from '$lib/utils/boardGeometry.js'
    import { NAME_TAG_SIZE, nameTagWidth, nameTagged } from '$lib/utils/mapLabels.js'

    const gameSession = getGameSession()

    // A long press shows the tag and never picks; a press that moves this far is a pan instead.
    const LONG_PRESS_MS = 450
    const DRIFT = 8

    // The cities whose names have given way to their cubes, while no picks are lit.
    const named = $derived(
        gameSession.picks.length > 0
            ? []
            : MAP_HEXES.filter(
                  (hex) =>
                      hex.name && nameTagged(hex, occupants(gameSession.gameState, hex.id).length)
              ).map((hex) => ({ hexId: hex.id, name: hex.name ?? '' }))
    )

    let shown: HexId | undefined = $state()
    const tag = $derived.by(() => {
        const city = named.find((candidate) => candidate.hexId === shown)
        if (!city) return undefined
        const center = centerOf(city.hexId)
        const width = nameTagWidth(city.name)
        return {
            name: city.name,
            x: center.x,
            y: center.y,
            path: `M${center.x - width / 2} ${center.y - 66} h${width} v24 h${-width / 2 + 7} l-7 8 l-7 -8 h${-width / 2 + 7} z`
        }
    })

    let pressTimer: ReturnType<typeof setTimeout> | undefined
    let pressStart: { x: number; y: number } | undefined

    function cancelPress() {
        clearTimeout(pressTimer)
        pressTimer = undefined
        pressStart = undefined
    }

    function onPointerEnter(event: PointerEvent, hexId: HexId) {
        if (event.pointerType === 'mouse' && event.buttons === 0) shown = hexId
    }

    function onPointerLeave(event: PointerEvent, hexId: HexId) {
        if (event.pointerType === 'mouse' && shown === hexId) shown = undefined
    }

    function onPointerDown(event: PointerEvent, hexId: HexId) {
        if (event.pointerType === 'mouse') return
        cancelPress()
        pressStart = { x: event.clientX, y: event.clientY }
        pressTimer = setTimeout(() => {
            shown = hexId
            pressTimer = undefined
        }, LONG_PRESS_MS)
    }

    // A press anywhere but on the tagged city puts its tag away.
    function onAnyPointerDown(event: PointerEvent) {
        const target = event.target
        const city = target instanceof Element ? target.getAttribute('data-city') : null
        if (city !== shown) shown = undefined
    }

    function onKey(event: KeyboardEvent, hexId: HexId) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            shown = shown === hexId ? undefined : hexId
        }
    }

    onDestroy(cancelPress)

    // A drag hides the tag, as a pan starts.
    function onPointerMove(event: PointerEvent) {
        if (event.pointerType === 'mouse' && event.buttons !== 0) {
            shown = undefined
            return
        }
        if (
            pressStart &&
            Math.hypot(event.clientX - pressStart.x, event.clientY - pressStart.y) > DRIFT
        ) {
            cancelPress()
        }
    }
</script>

<svelte:window onpointerdown={onAnyPointerDown} />

<g class="name-tags">
    {#each named as city (city.hexId)}
        <polygon
            class="city"
            role="button"
            tabindex="0"
            aria-label={city.name}
            aria-pressed={shown === city.hexId}
            points={hexPoints(centerOf(city.hexId))}
            fill="none"
            pointer-events="all"
            data-city={city.hexId}
            onpointerenter={(event) => onPointerEnter(event, city.hexId)}
            onpointerleave={(event) => onPointerLeave(event, city.hexId)}
            onpointerdown={(event) => onPointerDown(event, city.hexId)}
            onpointermove={onPointerMove}
            onpointerup={cancelPress}
            onpointercancel={cancelPress}
            onclick={() => (shown = city.hexId)}
            onkeydown={(event) => onKey(event, city.hexId)}
            onfocus={() => (shown = city.hexId)}
            onblur={() => (shown = undefined)}
        ></polygon>
    {/each}
    {#if tag}
        <g class="tag" pointer-events="none" aria-hidden="true" data-name-tag={tag.name}>
            <path d={tag.path} fill="var(--tp-name-tag)" stroke="var(--tp-gold)" stroke-width="2"
            ></path>
            <text
                x={tag.x}
                y={tag.y - 49}
                text-anchor="middle"
                font-size={NAME_TAG_SIZE}
                fill="var(--tp-ink)">{tag.name}</text
            >
        </g>
    {/if}
</g>

<style>
    .city {
        outline: none;
        -webkit-touch-callout: none;
    }

    .tag text {
        font-family: var(--tp-font-figures);
        font-weight: 700;
    }
</style>
