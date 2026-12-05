<script lang="ts">
    import { pointsOfColour, type City, type Hex } from '@tabletop/sncf'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { HEX_RADIUS } from '$lib/utils/boardLayout.js'
    import { BADGE, centredBaseline, nameLines } from '$lib/utils/hexLayout.js'
    import { CITY_STYLE } from '$lib/utils/style.js'

    const gameSession = getGameSession()

    const board = $derived(gameSession.board)
    const layout = $derived(gameSession.layout)

    // Every kind of hex is a flat fill: rural cream, a suburb darker cream, Paris slate, a city a
    // pale tint of its points colour.
    function fillOf(hex: Hex): string {
        switch (hex.kind) {
            case 'rural':
                return 'var(--sn-rural)'
            case 'suburb':
                return 'var(--sn-suburb)'
            case 'paris':
                return 'var(--sn-paris)'
            case 'city':
                return CITY_STYLE[board.city(hex.cityId).colour].tint
        }
    }

    function cityOf(hex: Hex): City | undefined {
        return hex.kind === 'city' ? board.city(hex.cityId) : undefined
    }
</script>

<g class="hexes" aria-hidden="true">
    {#each board.hexes as hex (hex.id)}
        <polygon
            points={layout.points(layout.center(hex.id), HEX_RADIUS)}
            fill={fillOf(hex)}
            stroke="var(--sn-hex-edge)"
            stroke-width="1.2"
            data-hex={hex.id}
            data-kind={hex.kind}
        ></polygon>
    {/each}
    {#each board.hexes as hex (hex.id)}
        {@const center = layout.center(hex.id)}
        {@const city = cityOf(hex)}
        {#if hex.kind === 'paris'}
            <text
                class="paris"
                x={center.x}
                y={centredBaseline(center.y, 11)}
                font-size="11"
                fill="var(--sn-on-paris)">Paris</text
            >
        {:else if city}
            {@const style = CITY_STYLE[city.colour]}
            <g transform="translate({center.x} {center.y})" data-city={city.id}>
                <circle
                    cx={BADGE.x}
                    cy={BADGE.y}
                    r={BADGE.r}
                    fill={style.badge}
                    stroke={style.badgeEdge}
                    stroke-width="1"
                ></circle>
                <text
                    class="badge"
                    x={BADGE.x}
                    y={centredBaseline(BADGE.y, BADGE.fontSize)}
                    font-size={BADGE.fontSize}
                    fill={style.badgeText}>{pointsOfColour(board.id, city.colour)}</text
                >
                {#each nameLines(layout.orientation, city.name) as line (line.text)}
                    <text
                        class="name"
                        x={line.x}
                        y={line.y}
                        font-size={line.fontSize.toFixed(2)}
                        fill="var(--sn-city-name)">{line.text}</text
                    >
                {/each}
            </g>
        {/if}
    {/each}
</g>

<style>
    .name,
    .badge,
    .paris {
        font-family: var(--sn-font-map);
        font-weight: 700;
        text-anchor: middle;
    }
</style>
