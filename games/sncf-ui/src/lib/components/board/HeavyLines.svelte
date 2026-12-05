<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const gameSession = getGameSession()

    // Every heavy line as one path along the side the two hexes share, drawn black as printed.
    const path = $derived(
        gameSession.board.impassable
            .map(([a, b]) => {
                const { from, to } = gameSession.layout.sharedSide(a, b)
                return `M${from.x.toFixed(1)} ${from.y.toFixed(1)}L${to.x.toFixed(1)} ${to.y.toFixed(1)}`
            })
            .join('')
    )
</script>

{#if path}
    <path
        class="heavy"
        d={path}
        fill="none"
        stroke="var(--sn-heavy)"
        stroke-width="4"
        stroke-linecap="round"
        aria-hidden="true"
    ></path>
{/if}
