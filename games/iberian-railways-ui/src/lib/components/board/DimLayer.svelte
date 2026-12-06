<script lang="ts">
    import { IBERIAN_MAP, type HexId } from '@tabletop/iberian-railways'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { hexCenter, hexOutline } from '$lib/utils/boardGeometry.js'

    const gameSession = getGameSession()

    // While there are picks or staged cubes, every land hex that is neither a pick nor staged lies under one flat
    // translucent layer: a single path of their outlines, never opacity on a group, never over
    // the sea or the ground.
    const dim = $derived.by(() => {
        const lit = new Set<HexId>([
            ...gameSession.boardPicks.map((pick) => pick.hexId),
            ...gameSession.stagedHexes
        ])
        if (lit.size === 0) return ''
        return IBERIAN_MAP.hexes
            .filter((hex) => !lit.has(hex.id))
            .map((hex) => hexOutline(hexCenter(hex.id)))
            .join('')
    })
</script>

{#if dim}
    <path class="dim" d={dim} fill="var(--br-dim)" fill-opacity="0.32" aria-hidden="true"></path>
{/if}
