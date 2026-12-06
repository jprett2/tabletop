<script lang="ts">
    import { BALKAN_MAP } from '@tabletop/balkan-railways'
    import { cubeKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { CUBE_SIZE, STAGED_OUTLINE } from '$lib/utils/hexLayout.js'
    import { placeCubes, railwayLinks } from '$lib/utils/trackDrawing.js'
    import HexName from './HexName.svelte'

    const gameSession = getGameSession()

    const cubes = $derived(placeCubes(gameSession.cubesByHex))
    const links = $derived(railwayLinks(cubes))

    // Every urban hex's name at its foot, over the links and under the cubes; inner Istanbul's
    // is drawn with its hatch.
    const NAMES = BALKAN_MAP.hexes.flatMap((hex) => {
        const name = BALKAN_MAP.nameOf(hex.id)
        return name && hex.kind !== 'istanbul' ? [{ hexId: hex.id, name }] : []
    })
</script>

<g class="links" aria-hidden="true" stroke-linecap="round">
    {#each links as link, index (index)}
        <line
            x1={link.from.x}
            y1={link.from.y}
            x2={link.to.x}
            y2={link.to.y}
            stroke="var(--br-ink)"
            stroke-opacity="0.45"
            stroke-width="5.4"
        ></line>
        <line
            x1={link.from.x}
            y1={link.from.y}
            x2={link.to.x}
            y2={link.to.y}
            stroke={gameSession.colors.getPlayerUiColor(link.playerId)}
            stroke-width="3.4"
        ></line>
    {/each}
</g>
<g class="names">
    {#each NAMES as name (name.hexId)}
        <HexName hexId={name.hexId} name={name.name} />
    {/each}
</g>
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
            stroke-width="1.2"
            role="img"
            aria-label="{gameSession.getPlayerName(cube.playerId)}'s cube{cube.staged
                ? ', staged'
                : ''}"
            data-cube={cube.playerId}
            class="cube"
            {@attach gameSession.motion.target(cubeKey(cube.hexId, cube.playerId))}
        ></rect>
        {#if cube.staged}
            <rect
                x={cube.center.x - CUBE_SIZE / 2 - STAGED_OUTLINE}
                y={cube.center.y - CUBE_SIZE / 2 - STAGED_OUTLINE}
                width={CUBE_SIZE + 2 * STAGED_OUTLINE}
                height={CUBE_SIZE + 2 * STAGED_OUTLINE}
                rx="3.5"
                fill="none"
                stroke="var(--br-ink)"
                stroke-width="1.8"
                aria-hidden="true"
            ></rect>
        {/if}
    {/each}
</g>

<style>
    /* A cube pops in from its own centre when it comes back without an action. */
    .cube {
        transform-box: fill-box;
        transform-origin: center;
    }
</style>
