<script lang="ts">
    import { MAP_HEXES, mapHex, type HexId } from '@tabletop/texas-pacific'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { centerOf, hexPath, hexPoints } from '$lib/utils/boardGeometry.js'
    import { COST_TAG } from '$lib/utils/hexLayout.js'
    import { buildTag, pickLabel } from '$lib/utils/mapLabels.js'

    const gameSession = getGameSession()

    type Pick = { hexId: HexId; cost: number | undefined; choose: () => void }

    const picks: Pick[] = $derived([
        ...gameSession.buildTargets.map((target) => ({
            hexId: target.hexId,
            cost: target.cost,
            choose: () => gameSession.buildTrack(target.hexId)
        })),
        ...gameSession.ranchTargets.map((hexId) => ({
            hexId,
            cost: undefined,
            choose: () => gameSession.chooseRanch(hexId)
        }))
    ])

    // One flat translucent path over every hex that is not a pick; the ground is never dimmed.
    const dimPath = $derived.by(() => {
        if (picks.length === 0) return ''
        const lit = new Set(picks.map((pick) => pick.hexId))
        return MAP_HEXES.filter((hex) => !lit.has(hex.id))
            .map((hex) => hexPath(centerOf(hex.id)))
            .join('')
    })

    const built = $derived(gameSession.trackDecision?.built ?? [])

    function onKey(event: KeyboardEvent, pick: Pick) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            pick.choose()
        }
    }
</script>

<g class="pick-layer">
    {#if dimPath}
        <path class="dim" d={dimPath} fill="var(--tp-dim)" pointer-events="none" aria-hidden="true"
        ></path>
    {/if}
    {#each built as hexId (hexId)}
        <polygon
            class="built"
            points={hexPoints(centerOf(hexId), 37.6)}
            fill="none"
            stroke="var(--tp-ink)"
            stroke-width="3.4"
            pointer-events="none"
            aria-hidden="true"
            data-built={hexId}
        ></polygon>
    {/each}
    {#each picks as pick (pick.hexId)}
        {@const center = centerOf(pick.hexId)}
        <g
            class="pick"
            role="button"
            tabindex="0"
            aria-label={pickLabel(mapHex(pick.hexId), pick.cost)}
            data-hex={pick.hexId}
            onclick={() => pick.choose()}
            onkeydown={(event) => onKey(event, pick)}
        >
            <polygon class="hit" points={hexPoints(center)} fill="none" pointer-events="all"
            ></polygon>
            {#if pick.cost !== undefined}
                <rect
                    x={center.x + COST_TAG.x}
                    y={center.y + COST_TAG.y}
                    width={COST_TAG.width}
                    height={COST_TAG.height}
                    rx={COST_TAG.rx}
                    fill="var(--tp-tag)"
                    pointer-events="none"
                ></rect>
                <text
                    class="tag"
                    x={center.x + COST_TAG.x + COST_TAG.width / 2}
                    y={center.y + 4.6}
                    text-anchor="middle"
                    font-size={COST_TAG.fontSize}
                    fill="var(--tp-on-tag)"
                    pointer-events="none">{buildTag(pick.cost)}</text
                >
            {/if}
        </g>
    {/each}
</g>

<style>
    .pick {
        cursor: pointer;
        outline: none;
    }

    /* Keyboard focus only: an ink edge round the focused pick. */
    .pick:focus-visible .hit {
        stroke: var(--tp-ink);
        stroke-width: 2.5;
    }

    .tag {
        font-family: var(--tp-font-figures);
        font-weight: 700;
    }
</style>
