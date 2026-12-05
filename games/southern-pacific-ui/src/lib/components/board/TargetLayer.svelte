<script lang="ts">
    import { SP_MAP } from '@tabletop/southern-pacific'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { WATER_PATH } from '$lib/data/coast.js'
    import {
        HOME_RAILROADS,
        PICK_HIT,
        PICK_RING,
        PICK_RING_STROKE,
        TAG_BASELINE_LIFT,
        linkMidpoint,
        tagBox,
        type Rect
    } from '$lib/utils/boardLayout.js'
    import { placeLabel } from '$lib/utils/mapLabels.js'
    import { linkName } from '$lib/utils/mapNames.js'
    import CityMark from './CityMark.svelte'
    import LinkBox from './LinkBox.svelte'
    import LinkLine from './LinkLine.svelte'

    let { reach }: { reach: Rect } = $props()

    const gameSession = getGameSession()

    const RING_EDGE_INSET = 2.6
    const SALE_HALO_WIDTH = 10

    const rings = $derived(gameSession.placedRings)
    const labels = $derived(new Map(gameSession.cityLabels.map((label) => [label.cityId, label])))
    // The names no spot keeps clear of the rings, drawn again over them.
    const lifted = $derived(gameSession.cityLabels.filter((label) => label.lifted).map(placeLabel))

    // The ringed links and the link a sale is about, drawn again with the cities they join over
    // the dim layer and the sale's halo; each box and disc drawn again moves with the map's own.
    const emphasised = $derived([
        ...new Set([
            ...rings.map((ring) => ring.linkId),
            ...(gameSession.saleLinkId ? [gameSession.saleLinkId] : [])
        ])
    ])
    const emphasisedEnds = $derived([
        ...new Set(emphasised.flatMap((linkId) => SP_MAP.link(linkId).ends))
    ])

    // One flat translucent layer over the land, never the sea: the reach less the water.
    const dimPath = $derived(
        `M${reach.x} ${reach.y}h${reach.width}v${reach.height}h${-reach.width}Z${WATER_PATH}`
    )

    const saleEnds = $derived(
        gameSession.saleLinkId
            ? SP_MAP.link(gameSession.saleLinkId).ends.map((cityId) => SP_MAP.city(cityId))
            : []
    )

    function onKey(event: KeyboardEvent, linkId: string) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            void gameSession.clickLink(linkId)
        }
    }
</script>

<g class="targets">
    {#if rings.length > 0}
        <path
            d={dimPath}
            fill="var(--sp-dim)"
            fill-rule="evenodd"
            clip-path="url(#sp-reach)"
            pointer-events="none"
        ></path>
    {/if}
    <g class="emphasis" pointer-events="none">
        {#if saleEnds.length === 2}
            <line
                x1={saleEnds[0].x}
                y1={saleEnds[0].y}
                x2={saleEnds[1].x}
                y2={saleEnds[1].y}
                stroke="var(--sp-sale-halo)"
                stroke-width={SALE_HALO_WIDTH}
                stroke-linecap="round"
            ></line>
        {/if}
        {#each emphasised as linkId (linkId)}
            <LinkLine {linkId} owner={gameSession.linkOwners.get(linkId)} />
        {/each}
        {#each emphasised as linkId (linkId)}
            <LinkBox {linkId} owner={gameSession.linkOwners.get(linkId)} />
        {/each}
        {#each emphasisedEnds as cityId (cityId)}
            {@const label = labels.get(cityId)}
            {#if label}
                <CityMark
                    {label}
                    value={gameSession.cityValues.get(cityId) ?? 0}
                    home={HOME_RAILROADS.get(cityId)}
                />
            {/if}
        {/each}
        {#if gameSession.saleLinkId}
            {@const middle = linkMidpoint(gameSession.saleLinkId)}
            <!-- The link a sale is about, outlined in ink: it is not the viewer's pick. -->
            <rect
                x={middle.x - PICK_RING / 2}
                y={middle.y - PICK_RING / 2}
                width={PICK_RING}
                height={PICK_RING}
                rx="4"
                fill="none"
                stroke="var(--sp-sale-outline)"
                stroke-width="3"
            ></rect>
        {/if}
    </g>
    {#each rings as ring (ring.linkId)}
        {@const middle = linkMidpoint(ring.linkId)}
        {@const text = ring.tag}
        <!-- A ring: gold with an ink hairline inside, and a hit area a finger can take, the only
             thing on the map that takes a press. Its tag is drawn last. -->
        <g class="ring" pointer-events="none">
            <rect
                x={middle.x - PICK_RING / 2}
                y={middle.y - PICK_RING / 2}
                width={PICK_RING}
                height={PICK_RING}
                rx="4"
                fill="none"
                stroke="var(--sp-gold)"
                stroke-width={PICK_RING_STROKE}
            ></rect>
            <rect
                x={middle.x - PICK_RING / 2 + RING_EDGE_INSET}
                y={middle.y - PICK_RING / 2 + RING_EDGE_INSET}
                width={PICK_RING - 2 * RING_EDGE_INSET}
                height={PICK_RING - 2 * RING_EDGE_INSET}
                rx="3"
                fill="none"
                stroke="var(--sp-ring-edge)"
                stroke-width="1"
            ></rect>
        </g>
        <rect
            class="hit"
            role="button"
            tabindex="0"
            aria-label="{linkName(ring.linkId)} {text}"
            data-link={ring.linkId}
            x={middle.x - PICK_HIT / 2}
            y={middle.y - PICK_HIT / 2}
            width={PICK_HIT}
            height={PICK_HIT}
            rx="5"
            fill="none"
            pointer-events="all"
            onclick={() => gameSession.clickLink(ring.linkId)}
            onkeydown={(event) => onKey(event, ring.linkId)}
        ></rect>
    {/each}
    <!-- A name no spot keeps clear of the rings, over them, so a ring never covers a name. -->
    {#each lifted as name (name.cityId)}
        <text
            class="name"
            data-lifted={name.cityId}
            x={name.x}
            y={name.y}
            text-anchor={name.anchor}
            pointer-events="none">{name.name}</text
        >
    {/each}
    <!-- Each ring's tag, on the side of its ring the names leave it (above unless a name or
         another tag needs the room), over every ring and name so its figure always reads. -->
    <g class="tags" pointer-events="none">
        {#each rings as ring (ring.linkId)}
            {@const tag = tagBox(ring)}
            <rect
                x={tag.x}
                y={tag.y}
                width={tag.width}
                height={tag.height}
                rx="4"
                fill="var(--sp-tag)"
            ></rect>
            <text
                class="tag"
                data-tag={ring.linkId}
                x={tag.x + tag.width / 2}
                y={tag.y + tag.height - TAG_BASELINE_LIFT}
                text-anchor="middle">{ring.tag}</text
            >
        {/each}
    </g>
</g>

<style>
    .tag {
        fill: var(--sp-on-tag);
        font-family: var(--sp-font-map);
        font-size: 12px;
        font-weight: 800;
    }

    .name {
        fill: var(--sp-on-map);
        font-family: var(--sp-font-map);
        font-size: 13px;
        font-weight: 700;
        paint-order: stroke;
        stroke: var(--sp-land);
        stroke-linejoin: round;
        stroke-width: 3.2px;
    }

    .hit {
        cursor: pointer;
        outline: none;
    }

    /* Keyboard focus only: an ink edge round the focused ring. */
    .hit:focus-visible {
        stroke: var(--sp-ink);
        stroke-width: 2;
    }
</style>
