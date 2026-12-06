<script lang="ts">
    import { cubeKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { CUBE_SIZE } from '$lib/utils/hexLayout.js'
    import { placeCubes } from '$lib/utils/trackDrawing.js'

    const gameSession = getGameSession()

    const cubes = $derived(placeCubes(gameSession.cubesByHex))
</script>

<g class="cubes">
    {#each cubes as cube (`${cube.hexId}|${cube.playerId}`)}
        <rect
            x={cube.center.x - CUBE_SIZE / 2}
            y={cube.center.y - CUBE_SIZE / 2}
            width={CUBE_SIZE}
            height={CUBE_SIZE}
            rx="2"
            fill={gameSession.colors.getPlayerUiColor(cube.playerId)}
            stroke="var(--br-ink)"
            stroke-width="1.1"
            role="img"
            aria-label="{gameSession.getPlayerName(cube.playerId)}'s cube{cube.staged
                ? ', staged'
                : ''}"
            data-cube={cube.playerId}
            data-hex={cube.hexId}
            class="cube"
            {@attach gameSession.motion.target(cubeKey(cube.hexId, cube.playerId))}
        ></rect>
    {/each}
</g>

<style>
    /* A cube pops in from its own centre when it comes back without an action. */
    .cube {
        transform-box: fill-box;
        transform-origin: center;
    }
</style>
