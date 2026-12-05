<script lang="ts">
    import { colourOf, type HexId } from '@tabletop/gulf-mobile-ohio'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { HEX_HALF_HEIGHT } from '$lib/utils/boardGeometry.js'
    import { PILL, centredBaseline, pillBoxes } from '$lib/utils/hexLayout.js'
    import { COLOUR_STYLE } from '$lib/utils/style.js'

    // The tag over a hex naming its railroads by abbreviation, each pill in its colour, with a
    // pointer down to the hex. It takes no press.
    let { hexId }: { hexId: HexId | undefined } = $props()

    const gameSession = getGameSession()

    const entries = $derived(hexId ? gameSession.railroadTagOf(hexId) : [])
    const pills = $derived(pillBoxes(entries.map((entry) => entry.text)))
    const center = $derived(hexId ? gameSession.geometry.center(hexId) : undefined)

    // The tag sits a pill's height above the hex's top edge.
    const TOP = -HEX_HALF_HEIGHT - 2 * PILL.height - 6
    const PAD = 3
</script>

{#if center && pills.length > 0}
    {@const left = pills[0].x - PAD}
    {@const width =
        pills[pills.length - 1].x + pills[pills.length - 1].width - pills[0].x + 2 * PAD}
    <g
        class="railroad-tag"
        transform="translate({center.x} {center.y})"
        pointer-events="none"
        aria-hidden="true"
    >
        <rect
            x={left}
            y={TOP - PAD}
            {width}
            height={PILL.height + 2 * PAD}
            rx="4"
            fill="var(--gmo-panel)"
            stroke="var(--gmo-gold)"
            stroke-width="1.5"
        ></rect>
        <path
            d="M-5 {TOP + PILL.height + PAD} L0 {TOP + PILL.height + PAD + 6} L5 {TOP +
                PILL.height +
                PAD}Z"
            fill="var(--gmo-gold)"
        ></path>
        {#each pills as pill, index (pill.text)}
            {@const style =
                COLOUR_STYLE[colourOf(gameSession.gameState.railroads, entries[index].railroadId)]}
            <rect
                x={pill.x}
                y={TOP}
                width={pill.width}
                height={PILL.height}
                rx={PILL.height / 2}
                fill={style.fill}
            ></rect>
            <text
                class="figure"
                x={pill.x + pill.width / 2}
                y={centredBaseline(TOP + PILL.height / 2, PILL.fontSize)}
                font-size={PILL.fontSize}
                fill={style.text}>{pill.text}</text
            >
        {/each}
    </g>
{/if}

<style>
    .figure {
        font-family: var(--gmo-font-map);
        font-weight: 700;
        text-anchor: middle;
    }
</style>
