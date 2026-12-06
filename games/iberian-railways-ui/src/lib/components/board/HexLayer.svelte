<script lang="ts">
    import { IBERIAN_MAP } from '@tabletop/iberian-railways'
    import { RIVER_PATHS } from '$lib/data/coast.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { HEX_RADIUS, fromGrid, hexCenter, hexPoints } from '$lib/utils/boardGeometry.js'
    import { MADRID_NAME, RING } from '$lib/utils/hexLayout.js'
    import { TERRAIN_RING, hexFill } from '$lib/utils/hexStyle.js'

    const gameSession = getGameSession()

    const HEXES = IBERIAN_MAP.hexes.map((hex) => ({
        hexId: hex.id,
        kind: hex.kind,
        center: hexCenter(hex.id),
        points: hexPoints(hexCenter(hex.id))
    }))

    const RINGED = HEXES.flatMap((hex) => {
        const stroke = TERRAIN_RING[hex.kind]
        return stroke
            ? [{ ...hex, stroke, points: hexPoints(hex.center, HEX_RADIUS * RING.terrain.scale) }]
            : []
    })

    const MADRID_RING = HEXES.filter((hex) => hex.kind === 'outer-madrid').map((hex) =>
        hexPoints(hex.center, HEX_RADIUS * RING.madridEdge.scale)
    )
    const MADRID_INNER = HEXES.filter((hex) => hex.kind === 'inner-madrid')

    const shift = fromGrid({ x: 0, y: 0 })

    const atlas = $derived(gameSession.boardLook === 'atlas')
</script>

<g class="hexes" aria-hidden="true">
    {#each HEXES as hex (hex.hexId)}
        <polygon
            class="hex"
            points={hex.points}
            fill={hexFill(hex.hexId, hex.kind, gameSession.boardLook)}
            stroke={atlas ? 'var(--br-atlas-grid)' : 'var(--br-hex-edge)'}
            stroke-width={atlas ? 1 : 1.2}
        ></polygon>
    {/each}
    {#if atlas}
        <g
            transform="translate({shift.x} {shift.y})"
            fill="none"
            stroke="var(--br-atlas-river)"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
        >
            {#each RIVER_PATHS as river, index (index)}
                <path d={river}></path>
            {/each}
        </g>
    {/if}
    {#each RINGED as hex (hex.hexId)}
        <polygon
            points={hex.points}
            fill="none"
            stroke={hex.stroke}
            stroke-width={atlas ? RING.terrain.atlas : RING.terrain.classic}
        ></polygon>
    {/each}
    {#each MADRID_RING as points (points)}
        <polygon
            {points}
            fill="none"
            stroke="var(--br-madrid-edge)"
            stroke-width={RING.madridEdge.width}
        ></polygon>
    {/each}
    {#each MADRID_INNER as hex (hex.hexId)}
        <text
            class="madrid"
            x={hex.center.x}
            y={hex.center.y + MADRID_NAME.baseline}
            font-size={MADRID_NAME.size}
            fill="var(--br-madrid-name)">MADRID</text
        >
    {/each}
</g>

<style>
    .madrid {
        font-family: var(--br-font-map);
        font-weight: 700;
        letter-spacing: 0.4px;
        text-anchor: middle;
    }
</style>
