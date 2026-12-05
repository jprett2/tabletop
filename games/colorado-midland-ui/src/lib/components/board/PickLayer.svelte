<script lang="ts">
    import { coloradoBoard, type HexId } from '@tabletop/colorado-midland'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { HEX_RADIUS, hexCenter, hexOutline, hexPoints } from '$lib/utils/boardGeometry.js'
    import { COST_TAG, centredBaseline } from '$lib/utils/hexLayout.js'
    import { cityName, districtName } from '$lib/utils/style.js'

    const gameSession = getGameSession()
    const board = coloradoBoard()

    // A pick's ring, just inside its edge: a gold band with a fine ink rule outside it, crisp on a
    // light hex and on the dimmed ones round it.
    const RING = { edge: 1, width: 2.6 }

    const picks = $derived(gameSession.boardPicks)

    // While there are picks, every other hex lies under one flat translucent layer: a single path
    // of their outlines, never opacity on a group.
    const dim = $derived.by(() => {
        if (picks.length === 0) return ''
        const picked = new Set<HexId>(picks.map((pick) => pick.hexId))
        return board.hexes
            .filter((hex) => !picked.has(hex.id))
            .map((hex) => hexOutline(hexCenter(hex.id)))
            .join('')
    })

    // The pick's accessible name: the place, or a plain hex, and its cost.
    function label(hexId: HexId, cost: number | undefined): string {
        const city = board.cityIn(hexId)
        const district = board.districtIn(hexId)
        const place = city ? cityName(city) : district ? districtName(district) : 'Hex'
        return cost === undefined ? place : `${place}, ${cost}`
    }

    function onKey(event: KeyboardEvent, hexId: HexId) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            void gameSession.chooseHex(hexId)
        }
    }
</script>

{#if dim}
    <path class="dim" d={dim} fill="var(--cm-dim)" fill-opacity="0.38" aria-hidden="true"></path>
{/if}
<!-- The picks: each whole hex takes the press, inside its ring, with its cost tag at its top
     right; nothing else on the map takes a press. -->
<g class="picks">
    {#each picks as pick (pick.hexId)}
        {@const center = hexCenter(pick.hexId)}
        <g
            class="pick"
            role="button"
            tabindex="0"
            aria-label={label(pick.hexId, pick.cost)}
            aria-disabled={!gameSession.canAct}
            data-pick={pick.hexId}
            onclick={() => gameSession.chooseHex(pick.hexId)}
            onkeydown={(event) => onKey(event, pick.hexId)}
        >
            <polygon class="hit" points={hexPoints(center)} fill="none" pointer-events="all"
            ></polygon>
            <polygon
                points={hexPoints(center, HEX_RADIUS - RING.edge / 2)}
                fill="none"
                stroke="var(--cm-ink)"
                stroke-width={RING.edge}
                stroke-linejoin="round"
                pointer-events="none"
            ></polygon>
            <polygon
                points={hexPoints(center, HEX_RADIUS - RING.edge - RING.width / 2)}
                fill="none"
                stroke="var(--cm-gold)"
                stroke-width={RING.width}
                stroke-linejoin="round"
                pointer-events="none"
            ></polygon>
            {#if pick.cost !== undefined}
                <g transform="translate({center.x} {center.y})" pointer-events="none">
                    <rect
                        x={COST_TAG.x - COST_TAG.size / 2}
                        y={COST_TAG.y - COST_TAG.size / 2}
                        width={COST_TAG.size}
                        height={COST_TAG.size}
                        rx="2"
                        fill="var(--cm-gold-fill)"
                        stroke="var(--cm-ink)"
                        stroke-width="1"
                    ></rect>
                    <text
                        class="cost"
                        x={COST_TAG.x}
                        y={centredBaseline(COST_TAG.y, COST_TAG.fontSize)}
                        font-size={COST_TAG.fontSize}
                        fill="var(--cm-ink)">{pick.cost}</text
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
        stroke: var(--cm-ink);
        stroke-width: 2.5;
    }

    .cost {
        font-family: var(--cm-font-map);
        font-weight: 700;
        text-anchor: middle;
    }
</style>
