<script lang="ts">
    import { COAST_PATH, WATER_PATH } from '$lib/data/coast.js'
    import type { Rect } from '$lib/utils/boardLayout.js'

    // `reach` is as far as the frame can show; the land and the water stop there.
    let { reach }: { reach: Rect } = $props()

    // The two water lines follow the shore a little out to sea.
    const WATER_LINES = [
        { dx: 3, dy: 6 },
        { dx: 6, dy: 12 }
    ]
</script>

<!-- The land fills everything the frame can show, so it is the ground under the map in the
     column and in full screen alike; the Gulf is drawn over it, with two fine water lines, both
     inside one clip of the water, and the shore line. No state lines, rivers or terrain. -->
<g class="ground" pointer-events="none">
    <defs>
        <clipPath id="sp-reach">
            <rect x={reach.x} y={reach.y} width={reach.width} height={reach.height}></rect>
        </clipPath>
        <clipPath id="sp-water">
            <path d={WATER_PATH}></path>
        </clipPath>
    </defs>
    <rect x={reach.x} y={reach.y} width={reach.width} height={reach.height} fill="var(--sp-land)"
    ></rect>
    <g clip-path="url(#sp-reach)">
        <path d={WATER_PATH} fill="var(--sp-water)"></path>
        <g clip-path="url(#sp-water)" fill="none" stroke="var(--sp-water-line)" stroke-width="1">
            {#each WATER_LINES as line (line.dy)}
                <path d={COAST_PATH} transform="translate({line.dx} {line.dy})"></path>
            {/each}
        </g>
        <path d={COAST_PATH} fill="none" stroke="var(--sp-coast)" stroke-width="1.3"></path>
    </g>
</g>
