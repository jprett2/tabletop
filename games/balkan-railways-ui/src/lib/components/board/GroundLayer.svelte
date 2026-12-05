<script lang="ts">
    import { LAND_PATHS, SHORE_PATHS } from '$lib/data/coast.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { BOARD, fromGrid, type BoardRect } from '$lib/utils/boardGeometry.js'
    import { SEA_NAME, SEA_NAMES } from '$lib/utils/seaNames.js'

    // The part of the surface the frame can show at its smallest zoom; the ground stops there.
    let { reach }: { reach: BoardRect | undefined } = $props()

    const gameSession = getGameSession()

    const ground = $derived(reach ?? BOARD)
    const shift = fromGrid({ x: 0, y: 0 })

    // Three fine water lines along the shore: each a wide stroke in the line colour under a
    // slightly narrower one in the sea's.
    const WATER_LINES = [22, 14, 7]
</script>

<g class="ground" aria-hidden="true">
    {#if gameSession.boardLook === 'atlas'}
        <rect
            x={ground.x}
            y={ground.y}
            width={ground.width}
            height={ground.height}
            fill="var(--br-sea)"
        ></rect>
        <g transform="translate({shift.x} {shift.y})" fill="none" stroke-linejoin="round">
            {#each WATER_LINES as width (width)}
                {#each SHORE_PATHS as shore, index (index)}
                    <path d={shore} stroke="var(--br-sea-line)" stroke-width={width + 1.1}></path>
                    <path d={shore} stroke="var(--br-sea)" stroke-width={width - 1.1}></path>
                {/each}
            {/each}
            {#each LAND_PATHS as land, index (index)}
                <path d={land} fill="var(--br-land)" stroke="none"></path>
            {/each}
            {#each SHORE_PATHS as shore, index (index)}
                <path d={shore} stroke="var(--br-coast)" stroke-width="1.3"></path>
            {/each}
        </g>
        {#each SEA_NAMES as name (name.text)}
            <text
                class="sea-name"
                x={name.x}
                y={name.y}
                font-size={SEA_NAME.size}
                textLength={name.box.width}
                lengthAdjust="spacingAndGlyphs"
                fill="var(--br-sea-name)">{name.text}</text
            >
        {/each}
    {:else}
        <rect
            x={ground.x}
            y={ground.y}
            width={ground.width}
            height={ground.height}
            fill="var(--br-ground)"
        ></rect>
    {/if}
</g>

<style>
    .sea-name {
        font-family: var(--br-font-sea);
        font-style: italic;
        font-weight: 600;
        letter-spacing: 0.5px;
        text-anchor: middle;
    }
</style>
