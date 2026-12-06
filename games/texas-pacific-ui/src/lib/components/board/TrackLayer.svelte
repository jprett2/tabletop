<script lang="ts">
    import { HexKind, MAP_HEXES, occupants } from '@tabletop/texas-pacific'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { hexCenter } from '$lib/utils/boardGeometry.js'
    import { CUBE_RX, TAG_SHIFT, hexMarks } from '$lib/utils/hexLayout.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'

    let { tagged }: { tagged: ReadonlySet<string> } = $props()

    const gameSession = getGameSession()

    // The railroad cubes in each hex, in railroad order.
    const pieces = $derived(
        MAP_HEXES.flatMap((hex) => {
            const railroadIds = occupants(gameSession.gameState, hex.id)
            if (railroadIds.length === 0) return []
            const marker =
                hex.kind === HexKind.Ranch && gameSession.gameState.ranchesOnMap.includes(hex.id)
            const { cubes } = hexMarks(
                hex,
                railroadIds.length,
                marker,
                tagged.has(hex.id) ? TAG_SHIFT : 0
            )
            const center = hexCenter(hex)
            return railroadIds.map((railroadId, index) => ({
                key: `${hex.id}-${railroadId}`,
                hexId: hex.id,
                railroadId,
                x: center.x + cubes[index].x,
                y: center.y + cubes[index].y,
                size: cubes[index].size
            }))
        })
    )
</script>

<g class="track-layer" aria-hidden="true">
    {#each pieces as cube (cube.key)}
        <rect
            x={cube.x}
            y={cube.y}
            width={cube.size}
            height={cube.size}
            rx={CUBE_RX}
            fill={RAILROAD_STYLE[cube.railroadId].fill}
            stroke="var(--tp-cube-edge)"
            stroke-width="1.3"
            data-cube={cube.railroadId}
            data-hex={cube.hexId}
        ></rect>
    {/each}
</g>
