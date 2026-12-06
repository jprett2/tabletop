<script lang="ts">
    import { BALKAN_MAP } from '@tabletop/balkan-railways'
    import { routeLightKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { hexCenter, hexOutline } from '$lib/utils/boardGeometry.js'
    import { railwayShape } from '$lib/utils/routeMarks.js'
    import { placeCubes } from '$lib/utils/trackDrawing.js'

    // The route picker's marks under the cubes: every hex under one flat translucent layer, a
    // single path; an ink halo under each railway picked; a gold glow under each railway that may
    // come next. The cubes and links are drawn over them, so each railway stays in its colour.
    const gameSession = getGameSession()

    const DIM = BALKAN_MAP.hexes.map((hex) => hexOutline(hexCenter(hex.id))).join('')

    const placed = $derived(placeCubes(gameSession.cubesByHex))
    const picked = $derived(gameSession.routePicked.map((railway) => railwayShape(placed, railway)))
    const glowing = $derived(
        gameSession.canAct
            ? gameSession.routeCandidates.map((railway) => railwayShape(placed, railway))
            : []
    )
    // Contract, Animation plan: a claimed route's railways, lit one by one by the state-change
    // animator while the claim plays; each starts unseen.
    const lit = $derived(
        (gameSession.motion.routeLight ?? []).map((railway) => railwayShape(placed, railway))
    )
</script>

{#if gameSession.choosingRoute}
    <g class="route" aria-hidden="true" pointer-events="none" data-route-marks>
        <path d={DIM} fill="var(--br-dim)" fill-opacity="0.34"></path>
        {#each picked as shape, index (index)}
            <g data-route-halo={index + 1}>
                {#each shape.links as link, at (at)}
                    <line
                        x1={link.from.x}
                        y1={link.from.y}
                        x2={link.to.x}
                        y2={link.to.y}
                        stroke="var(--br-ink)"
                        stroke-width="11"
                        stroke-linecap="round"
                    ></line>
                {/each}
                {#each shape.cubes as cube, at (at)}
                    <circle cx={cube.x} cy={cube.y} r="11" fill="var(--br-ink)"></circle>
                {/each}
            </g>
        {/each}
        {#each glowing as shape, index (index)}
            <g data-route-glow>
                {#each shape.links as link, at (at)}
                    <line
                        x1={link.from.x}
                        y1={link.from.y}
                        x2={link.to.x}
                        y2={link.to.y}
                        stroke="var(--br-gold)"
                        stroke-width="11"
                        stroke-linecap="round"
                    ></line>
                {/each}
                {#each shape.cubes as cube, at (at)}
                    <circle cx={cube.x} cy={cube.y} r="11" fill="var(--br-gold)"></circle>
                {/each}
            </g>
        {/each}
    </g>
{/if}

<!-- Over the picker's marks, so each railway lights in gold as it is reached. -->
{#if lit.length > 0}
    <g class="route-light" aria-hidden="true" pointer-events="none" data-route-light>
        {#each lit as shape, index (index)}
            <g
                style:opacity="0"
                data-route-lit={index + 1}
                {@attach gameSession.motion.target(routeLightKey(index))}
            >
                {#each shape.links as link, at (at)}
                    <line
                        x1={link.from.x}
                        y1={link.from.y}
                        x2={link.to.x}
                        y2={link.to.y}
                        stroke="var(--br-gold)"
                        stroke-width="11"
                        stroke-linecap="round"
                    ></line>
                {/each}
                {#each shape.cubes as cube, at (at)}
                    <circle cx={cube.x} cy={cube.y} r="11" fill="var(--br-gold)"></circle>
                {/each}
            </g>
        {/each}
    </g>
{/if}
