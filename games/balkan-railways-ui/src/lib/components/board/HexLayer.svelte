<script lang="ts">
    import { BALKAN_MAP } from '@tabletop/balkan-railways'
    import { hexCenter, hexPoints } from '$lib/utils/boardGeometry.js'
    import { KIND_FILL } from '$lib/utils/hexStyle.js'

    const HEXES = BALKAN_MAP.hexes.map((hex) => ({
        hexId: hex.id,
        points: hexPoints(hexCenter(hex.id)),
        fill: KIND_FILL[hex.kind]
    }))
</script>

<g class="hexes" aria-hidden="true">
    {#each HEXES as hex (hex.hexId)}
        <polygon points={hex.points} fill={hex.fill} stroke="var(--br-hex-edge)" stroke-width="1.6"
        ></polygon>
    {/each}
</g>
