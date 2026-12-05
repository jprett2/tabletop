<script lang="ts">
    import { coloradoBoard, type HexId, type RailroadId } from '@tabletop/colorado-midland'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { hexCenter } from '$lib/utils/boardGeometry.js'
    import { cubeBoxes, type HexFace } from '$lib/utils/hexLayout.js'
    import Cube from './Cube.svelte'

    const gameSession = getGameSession()
    const board = coloradoBoard()

    function faceOf(hexId: HexId): HexFace {
        const terrain = board.terrain(hexId)
        if (terrain === 'city' || terrain === 'district') return 'named'
        return terrain === 'pass' ? 'pass' : 'plain'
    }

    // Each hex's railroads, a cube each in a row, as many as fit its kind of hex.
    const hexes = $derived(
        Object.entries(gameSession.gameState.track).flatMap(([hexId, railroadIds]) =>
            board.hasHex(hexId) && railroadIds && railroadIds.length > 0
                ? [{ hexId, railroadIds: [...railroadIds] }]
                : []
        )
    )

    function cubesOf(hexId: HexId, railroadIds: RailroadId[]) {
        const boxes = cubeBoxes(faceOf(hexId), railroadIds.length)
        return railroadIds.map((railroadId, index) => ({ railroadId, box: boxes[index] }))
    }
</script>

<g class="track" aria-hidden="true">
    {#each hexes as { hexId, railroadIds } (hexId)}
        {@const center = hexCenter(hexId)}
        {#each cubesOf(hexId, railroadIds) as cube (cube.railroadId)}
            <Cube {center} box={cube.box} railroadId={cube.railroadId} />
        {/each}
    {/each}
</g>
