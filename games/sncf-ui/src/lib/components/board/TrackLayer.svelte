<script lang="ts">
    import type { HexId, RailroadId } from '@tabletop/sncf'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { cubeBoxes, type HexFace } from '$lib/utils/hexLayout.js'
    import Cube from './Cube.svelte'

    const gameSession = getGameSession()

    function faceOf(hexId: HexId): HexFace {
        const kind = gameSession.board.kind(hexId)
        return kind === 'city' ? 'city' : kind === 'paris' ? 'paris' : 'plain'
    }

    // Each hex's railroads, a cube each, side by side where a hex holds two.
    const hexes = $derived(
        Object.entries(gameSession.gameState.track).flatMap(([hexId, railroadIds]) =>
            gameSession.board.hasHex(hexId) && railroadIds && railroadIds.length > 0
                ? [{ hexId, railroadIds: [...railroadIds] }]
                : []
        )
    )

    function cubesOf(hexId: HexId, railroadIds: RailroadId[]) {
        const boxes = cubeBoxes(faceOf(hexId), railroadIds.length)
        return railroadIds.flatMap((railroadId, index) => {
            const box = boxes[index]
            return box ? [{ railroadId, box }] : []
        })
    }
</script>

<g class="track" aria-hidden="true">
    {#each hexes as { hexId, railroadIds } (hexId)}
        {@const center = gameSession.layout.center(hexId)}
        {#each cubesOf(hexId, railroadIds) as cube (cube.railroadId)}
            <Cube {center} box={cube.box} railroadId={cube.railroadId} />
        {/each}
    {/each}
</g>
