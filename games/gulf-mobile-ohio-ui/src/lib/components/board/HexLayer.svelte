<script lang="ts">
    import type { Hex, RailroadId } from '@tabletop/gulf-mobile-ohio'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { hexPoints } from '$lib/utils/boardGeometry.js'
    import {
        DISC,
        NAME,
        PILL,
        RURAL_SQUARE,
        centredBaseline,
        nameFit,
        pillBoxes
    } from '$lib/utils/hexLayout.js'

    const gameSession = getGameSession()

    const board = $derived(gameSession.board)
    const geometry = $derived(gameSession.geometry)

    // Every kind of hex is a flat fill: rural cream with a faint square, a city pale green, a city
    // where no railroad starts light grey, a mountain dark grey.
    function fillOf(hex: Hex): string {
        if (hex.kind !== 'city') {
            return hex.kind === 'rural' ? 'var(--gmo-rural)' : 'var(--gmo-mountain)'
        }
        return board.railroadsStartingIn(hex.cityId).length > 0
            ? 'var(--gmo-city)'
            : 'var(--gmo-city-quiet)'
    }

    // The railroads' states, those of a change under way while it plays.
    const railroads = $derived(gameSession.motion.railroads(gameSession.gameState.railroads))

    // The pills on a city's top edge: each railroad starting there that is not yet chartered, white
    // once available and grey before.
    function pillsOf(hex: Hex) {
        if (hex.kind !== 'city') return []
        const railroadIds = board
            .railroadsStartingIn(hex.cityId)
            .filter((railroadId: RailroadId) => railroads[railroadId]?.status !== 'chartered')
        const boxes = pillBoxes(
            railroadIds.map((railroadId) => board.railroad(railroadId).abbreviation)
        )
        return boxes.map((box, index) => ({
            ...box,
            available: railroads[railroadIds[index]]?.status === 'available'
        }))
    }
</script>

<g class="hexes" aria-hidden="true">
    {#each board.hexes as hex (hex.id)}
        {@const center = geometry.center(hex.id)}
        <polygon
            points={hexPoints(center)}
            fill={fillOf(hex)}
            stroke="var(--gmo-hex-edge)"
            stroke-width="1.6"
            data-hex={hex.id}
            data-kind={hex.kind}
        ></polygon>
        {#if hex.kind === 'rural'}
            <rect
                x={center.x - RURAL_SQUARE / 2}
                y={center.y - RURAL_SQUARE / 2}
                width={RURAL_SQUARE}
                height={RURAL_SQUARE}
                rx="2"
                fill="var(--gmo-rural-square)"
            ></rect>
        {/if}
    {/each}
    {#each board.hexes as hex (hex.id)}
        {#if hex.kind === 'city'}
            {@const center = geometry.center(hex.id)}
            {@const city = board.city(hex.cityId)}
            {@const fit = nameFit(city.name)}
            <g transform="translate({center.x} {center.y})" data-city={hex.cityId}>
                {#if city.twoVp}
                    <circle
                        cx={DISC.x}
                        cy={DISC.y}
                        r={DISC.r}
                        fill="var(--gmo-disc)"
                        stroke="var(--gmo-ink)"
                        stroke-width="1.2"
                    ></circle>
                    <text
                        class="figure"
                        x={DISC.x}
                        y={centredBaseline(DISC.y, DISC.fontSize)}
                        font-size={DISC.fontSize}
                        fill="var(--gmo-ink)">2</text
                    >
                {/if}
                <text
                    class="name"
                    x="0"
                    y={NAME.y}
                    font-size={fit.fontSize}
                    textLength={fit.textLength}
                    lengthAdjust={fit.textLength === undefined ? undefined : 'spacingAndGlyphs'}
                    fill="var(--gmo-city-name)">{city.name}</text
                >
            </g>
        {/if}
    {/each}
    <!-- The pills last, over the neighbouring hexes they reach into. -->
    {#each board.hexes as hex (hex.id)}
        {@const pills = pillsOf(hex)}
        {#if pills.length > 0}
            {@const center = geometry.center(hex.id)}
            <g transform="translate({center.x} {center.y})" data-pills={hex.id}>
                {#each pills as pill (pill.text)}
                    <rect
                        x={pill.x}
                        y={PILL.top}
                        width={pill.width}
                        height={PILL.height}
                        rx={PILL.height / 2}
                        fill={pill.available ? 'var(--gmo-tag)' : 'var(--gmo-tag-quiet)'}
                        stroke={pill.available ? 'var(--gmo-ink)' : 'var(--gmo-tag-quiet-line)'}
                        stroke-width="1"
                    ></rect>
                    <text
                        class="figure"
                        x={pill.x + pill.width / 2}
                        y={centredBaseline(PILL.top + PILL.height / 2, PILL.fontSize)}
                        font-size={PILL.fontSize}
                        fill={pill.available ? 'var(--gmo-ink)' : 'var(--gmo-tag-quiet-text)'}
                        >{pill.text}</text
                    >
                {/each}
            </g>
        {/if}
    {/each}
</g>

<style>
    .name,
    .figure {
        font-family: var(--gmo-font-map);
        font-weight: 700;
        text-anchor: middle;
    }
</style>
