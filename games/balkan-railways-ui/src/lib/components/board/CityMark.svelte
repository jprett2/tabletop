<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { HEX_RADIUS, hexCenter, hexPoints } from '$lib/utils/boardGeometry.js'

    // The city of the card pointed at in the cards panel: an ink ring round its hex with a pale
    // hairline inside, sized to the hex. Nothing else on the map changes.
    const gameSession = getGameSession()

    const center = $derived(
        gameSession.highlightedHex ? hexCenter(gameSession.highlightedHex) : undefined
    )
</script>

{#if center}
    <g class="city-mark" pointer-events="none" aria-hidden="true" data-city-mark>
        <polygon
            points={hexPoints(center, HEX_RADIUS * 0.93)}
            fill="none"
            stroke="var(--br-ink)"
            stroke-width="4"
        ></polygon>
        <polygon
            points={hexPoints(center, HEX_RADIUS * 0.8)}
            fill="none"
            stroke="var(--br-panel)"
            stroke-width="1.4"
        ></polygon>
    </g>
{/if}
