<script lang="ts">
    import { LINK_COST, SP_MAP } from '@tabletop/southern-pacific'
    import { LinkTargetKind, type LinkTarget } from '$lib/model/session.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { WATER_PATH } from '$lib/data/coast.js'
    import {
        HOME_RAILROADS,
        PICK_HIT,
        PICK_RING,
        TAG_GAP,
        TAG_HEIGHT,
        linkMidpoint,
        tagWidth,
        type Rect
    } from '$lib/utils/boardLayout.js'
    import { CITY_LABELS } from '$lib/utils/mapLabels.js'
    import { linkName } from '$lib/utils/mapNames.js'
    import CityMark from './CityMark.svelte'
    import LinkBox from './LinkBox.svelte'
    import LinkLine from './LinkLine.svelte'

    let { reach }: { reach: Rect } = $props()

    const gameSession = getGameSession()

    const RING_EDGE_INSET = 2.6
    const SALE_HALO_WIDTH = 10

    const LABELS = new Map(CITY_LABELS.map((label) => [label.cityId, label]))

    const targets = $derived(gameSession.linkTargets)

    // The cities the rings' links join, drawn again over the dim layer with their links.
    const ringEnds = $derived([
        ...new Set(targets.flatMap((target) => SP_MAP.link(target.linkId).ends))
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

    function tag(target: LinkTarget): string {
        switch (target.kind) {
            case LinkTargetKind.Free:
                return 'Free'
            case LinkTargetKind.Build:
                return `$${LINK_COST}`
            case LinkTargetKind.Buy:
                return 'Buy'
        }
    }

    function onKey(event: KeyboardEvent, linkId: string) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            void gameSession.clickLink(linkId)
        }
    }
</script>

<g class="targets">
    {#if targets.length > 0}
        <path
            d={dimPath}
            fill="var(--sp-dim)"
            fill-rule="evenodd"
            clip-path="url(#sp-reach)"
            pointer-events="none"
        ></path>
        <g pointer-events="none">
            {#each targets as target (target.linkId)}
                <LinkLine
                    linkId={target.linkId}
                    owner={gameSession.linkOwners.get(target.linkId)}
                />
            {/each}
            {#each targets as target (target.linkId)}
                <LinkBox linkId={target.linkId} owner={gameSession.linkOwners.get(target.linkId)} />
            {/each}
            {#each ringEnds as cityId (cityId)}
                {@const label = LABELS.get(cityId)}
                {#if label}
                    <CityMark
                        {label}
                        value={gameSession.cityValues.get(cityId) ?? 0}
                        home={HOME_RAILROADS.get(cityId)}
                    />
                {/if}
            {/each}
        </g>
    {/if}
    {#if gameSession.saleLinkId && saleEnds.length === 2}
        {@const middle = linkMidpoint(gameSession.saleLinkId)}
        <!-- The link a sale is about, outlined in ink: it is not the viewer's pick. -->
        <g class="sale" pointer-events="none">
            <line
                x1={saleEnds[0].x}
                y1={saleEnds[0].y}
                x2={saleEnds[1].x}
                y2={saleEnds[1].y}
                stroke="var(--sp-sale-halo)"
                stroke-width={SALE_HALO_WIDTH}
                stroke-linecap="round"
            ></line>
            <LinkLine
                linkId={gameSession.saleLinkId}
                owner={gameSession.linkOwners.get(gameSession.saleLinkId)}
            />
            <LinkBox
                linkId={gameSession.saleLinkId}
                owner={gameSession.linkOwners.get(gameSession.saleLinkId)}
            />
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
        </g>
    {/if}
    {#each targets as target (target.linkId)}
        {@const middle = linkMidpoint(target.linkId)}
        {@const text = tag(target)}
        {@const width = tagWidth(text)}
        <!-- A ring: gold with an ink hairline inside, its tag above, and a hit area a finger can
             take, the only thing on the map that takes a press. -->
        <g class="ring" pointer-events="none">
            <rect
                x={middle.x - PICK_RING / 2}
                y={middle.y - PICK_RING / 2}
                width={PICK_RING}
                height={PICK_RING}
                rx="4"
                fill="none"
                stroke="var(--sp-gold)"
                stroke-width="3.6"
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
            <rect
                x={middle.x - width / 2}
                y={middle.y - PICK_RING / 2 - TAG_GAP - TAG_HEIGHT}
                {width}
                height={TAG_HEIGHT}
                rx="4"
                fill="var(--sp-tag)"
            ></rect>
            <text
                class="tag"
                x={middle.x}
                y={middle.y - PICK_RING / 2 - TAG_GAP - 4}
                text-anchor="middle">{text}</text
            >
        </g>
        <rect
            class="hit"
            role="button"
            tabindex="0"
            aria-label="{linkName(target.linkId)} {text}"
            data-link={target.linkId}
            x={middle.x - PICK_HIT / 2}
            y={middle.y - PICK_HIT / 2}
            width={PICK_HIT}
            height={PICK_HIT}
            rx="5"
            fill="none"
            pointer-events="all"
            onclick={() => gameSession.clickLink(target.linkId)}
            onkeydown={(event) => onKey(event, target.linkId)}
        ></rect>
    {/each}
</g>

<style>
    .tag {
        fill: var(--sp-on-tag);
        font-family: var(--sp-font-condensed);
        font-size: 12px;
        font-weight: 800;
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
