<script lang="ts">
    import { SP_MAP, type RailroadId } from '@tabletop/southern-pacific'
    import {
        CITY_RADIUS,
        DISC_RADIUS,
        HOME_RING_RADIUS,
        HOME_RING_WIDTH
    } from '$lib/utils/boardLayout.js'
    import { placeLabel, type CityLabel } from '$lib/utils/mapLabels.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'

    let { label, value, home }: { label: CityLabel; value: number; home: RailroadId | undefined } =
        $props()

    const city = $derived(SP_MAP.city(label.cityId))
    const name = $derived(placeLabel(label))
</script>

<!-- A city nobody reaches is a small white circle; one a railroad reaches is a dark disc with its
     value now. A home city has a ring in its railroad's colour. The name always shows, haloed in
     the land's colour. -->
{#if home}
    <circle
        cx={city.x}
        cy={city.y}
        r={HOME_RING_RADIUS}
        fill="none"
        stroke={RAILROAD_STYLE[home].fill}
        stroke-width={HOME_RING_WIDTH}
    ></circle>
{/if}
{#if value > 0}
    <circle
        cx={city.x}
        cy={city.y}
        r={DISC_RADIUS}
        fill="var(--sp-disc)"
        stroke="var(--sp-city)"
        stroke-width="1.2"
    ></circle>
    <text class="value" x={city.x} y={city.y + 4} text-anchor="middle">${value}</text>
{:else}
    <circle
        cx={city.x}
        cy={city.y}
        r={CITY_RADIUS}
        fill="var(--sp-city)"
        stroke="var(--sp-city-edge)"
        stroke-width="1.6"
    ></circle>
{/if}
<text class="name" data-city={label.cityId} x={name.x} y={name.y} text-anchor={name.anchor}
    >{name.name}</text
>

<style>
    .value {
        fill: var(--sp-on-disc);
        font-family: var(--sp-font-condensed);
        font-size: 11.5px;
        font-weight: 800;
    }

    .name {
        fill: var(--sp-on-map);
        font-family: var(--sp-font-condensed);
        font-size: 13px;
        font-weight: 700;
        paint-order: stroke;
        stroke: var(--sp-land);
        stroke-linejoin: round;
        stroke-width: 3.2px;
    }
</style>
