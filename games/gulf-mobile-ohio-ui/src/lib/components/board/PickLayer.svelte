<script lang="ts">
    import type { HexId } from '@tabletop/gulf-mobile-ohio'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { HEX_RADIUS, hexOutline, hexPoints } from '$lib/utils/boardGeometry.js'
    import { centredBaseline } from '$lib/utils/hexLayout.js'

    const gameSession = getGameSession()

    const board = $derived(gameSession.board)
    const geometry = $derived(gameSession.geometry)

    // A pick's ring, inside its edge: a gold band with a fine ink rule inside it.
    const RING = { gold: 0.86, ink: 0.76, goldWidth: 4.5, inkWidth: 1.2 }
    // A build pick's tag at its top right: what a cube costs, in ink on pale gold.
    const TAG = { x: 7, y: -26, width: 22, height: 14, fontSize: 11 }

    const picks = $derived(gameSession.picks)

    // While there are picks, every other hex lies under one flat translucent layer: a single path
    // of their outlines, never opacity on a group.
    const dim = $derived.by(() => {
        if (picks.length === 0) return ''
        const picked = new Set<HexId>(picks.map((pick) => pick.hexId))
        return board.hexes
            .filter((hex) => !picked.has(hex.id))
            .map((hex) => hexOutline(geometry.center(hex.id)))
            .join('')
    })

    // The pick's accessible name: the city, or a plain hex, and its tag.
    function label(hexId: HexId, tag: string | undefined): string {
        const cityId = board.cityIn(hexId)
        const place = cityId ? board.city(cityId).name : 'Hex'
        return tag === undefined ? place : `${place}, ${tag}`
    }

    function onKey(event: KeyboardEvent, hexId: HexId) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            void gameSession.chooseHex(hexId)
        }
    }
</script>

{#if dim}
    <path
        class="dim"
        d={dim}
        fill="var(--gmo-dim)"
        fill-opacity="0.32"
        pointer-events="none"
        aria-hidden="true"
    ></path>
{/if}
<!-- The picks: each whole hex takes the press, inside its ring; nothing else on the map does. -->
<g class="picks">
    {#each picks as pick (pick.hexId)}
        {@const center = geometry.center(pick.hexId)}
        <g
            class="pick"
            role="button"
            tabindex="0"
            aria-label={label(pick.hexId, pick.tag)}
            aria-disabled={!gameSession.canAct}
            data-pick={pick.hexId}
            onclick={() => gameSession.chooseHex(pick.hexId)}
            onkeydown={(event) => onKey(event, pick.hexId)}
        >
            <polygon class="hit" points={hexPoints(center)} fill="none" pointer-events="all"
            ></polygon>
            <polygon
                points={hexPoints(center, HEX_RADIUS * RING.gold)}
                fill="none"
                stroke="var(--gmo-gold)"
                stroke-width={RING.goldWidth}
                stroke-linejoin="round"
                pointer-events="none"
            ></polygon>
            <polygon
                points={hexPoints(center, HEX_RADIUS * RING.ink)}
                fill="none"
                stroke="var(--gmo-ink)"
                stroke-width={RING.inkWidth}
                stroke-linejoin="round"
                pointer-events="none"
            ></polygon>
            {#if pick.tag !== undefined}
                <g transform="translate({center.x} {center.y})" pointer-events="none">
                    <rect
                        x={TAG.x}
                        y={TAG.y}
                        width={TAG.width}
                        height={TAG.height}
                        rx="3"
                        fill="var(--gmo-gold-fill)"
                        stroke="var(--gmo-gold)"
                        stroke-width="1.2"
                    ></rect>
                    <text
                        class="tag"
                        x={TAG.x + TAG.width / 2}
                        y={centredBaseline(TAG.y + TAG.height / 2, TAG.fontSize)}
                        font-size={TAG.fontSize}
                        fill="var(--gmo-ink)">{pick.tag}</text
                    >
                </g>
            {/if}
        </g>
    {/each}
</g>

<style>
    .pick {
        cursor: pointer;
        outline: none;
    }

    .pick[aria-disabled='true'] {
        cursor: default;
    }

    /* Keyboard focus only: an ink edge round the focused pick. */
    .pick:focus-visible .hit {
        stroke: var(--gmo-ink);
        stroke-width: 2.5;
    }

    .tag {
        font-family: var(--gmo-font-map);
        font-weight: 700;
        text-anchor: middle;
    }
</style>
