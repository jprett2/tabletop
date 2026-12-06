<script lang="ts">
    import { BORDER_PATH, LAND_PATHS, SHORE_PATHS } from '$lib/data/coast.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { BOARD, fromGrid, type BoardRect } from '$lib/utils/boardGeometry.js'
    import { GEO_NAMES, geoNameSize } from '$lib/utils/seaNames.js'

    // The part of the surface the frame can show at its smallest zoom; the ground stops there.
    let { reach }: { reach: BoardRect | undefined } = $props()

    const gameSession = getGameSession()

    const ground = $derived(reach ?? BOARD)
    const shift = fromGrid({ x: 0, y: 0 })

    // Two water lines along the shore: each a wide stroke in the line colour under a slightly
    // narrower one in the sea's.
    const WATER_LINES = [20, 11]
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
                    <path d={shore} stroke="var(--br-sea-line)" stroke-width={width + 1.2}></path>
                    <path d={shore} stroke="var(--br-sea)" stroke-width={width - 1.2}></path>
                {/each}
            {/each}
            {#each LAND_PATHS as land, index (index)}
                <path d={land} fill="var(--br-land)" stroke="none"></path>
            {/each}
            {#each SHORE_PATHS as shore, index (index)}
                <path d={shore} stroke="var(--br-shore)" stroke-width="1.2"></path>
            {/each}
            <path
                d={BORDER_PATH}
                stroke="var(--br-border)"
                stroke-width="1.2"
                stroke-dasharray="5 4"
            ></path>
        </g>
        {#each GEO_NAMES as name (name.text)}
            <text
                class="geo-name"
                x={name.x}
                y={name.y}
                font-size={geoNameSize(name.text)}
                textLength={name.box.width}
                lengthAdjust="spacingAndGlyphs"
                fill={name.on === 'land' ? 'var(--br-land-name)' : 'var(--br-sea-name)'}
                >{name.text}</text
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
    .geo-name {
        font-family: var(--br-font-map);
        font-style: italic;
        font-weight: 700;
        letter-spacing: 0.75px;
        text-anchor: middle;
    }
</style>
