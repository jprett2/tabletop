<script lang="ts">
    import {
        DALLAS,
        HexKind,
        MAP_HEXES,
        occupants,
        startCityRailroad,
        type MapHex
    } from '@tabletop/texas-pacific'
    import { ranchKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { hexCenter, hexPoints } from '$lib/utils/boardGeometry.js'
    import { COIN_RADIUS, TAG_SHIFT, coinCentres, ranchMarkerPlace } from '$lib/utils/hexLayout.js'
    import { nameFontSize, nameLines, namePrinted } from '$lib/utils/mapLabels.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'
    import RanchMarker from './RanchMarker.svelte'

    let { tagged }: { tagged: ReadonlySet<string> } = $props()

    const gameSession = getGameSession()

    function fillOf(hex: MapHex): string {
        switch (hex.kind) {
            case HexKind.City:
                return hex.west ? 'var(--tp-west)' : 'var(--tp-city)'
            case HexKind.Ranch:
                return 'var(--tp-ranch)'
            case HexKind.West:
                return 'var(--tp-west)'
            case HexKind.StartCity: {
                const railroadId = startCityRailroad(hex.id)
                return railroadId ? RAILROAD_STYLE[railroadId].fill : 'var(--tp-plain)'
            }
            case HexKind.Plain:
                return 'var(--tp-plain)'
        }
    }

    const hexes = $derived(
        MAP_HEXES.map((hex) => {
            const cubes = occupants(gameSession.gameState, hex.id).length
            const center = hexCenter(hex)
            const startRailroad = startCityRailroad(hex.id)
            return {
                hex,
                center,
                fill: fillOf(hex),
                edge: hex.kind === HexKind.City ? 'var(--tp-city-edge)' : 'var(--tp-plain-edge)',
                cubes,
                startRailroad,
                marker:
                    hex.kind === HexKind.Ranch &&
                    gameSession.gameState.ranchesOnMap.includes(hex.id),
                name: hex.name && namePrinted(hex, cubes) ? nameLines(hex.name) : [],
                nameShift: tagged.has(hex.id) ? TAG_SHIFT : 0
            }
        })
    )
</script>

<g class="map-layer" aria-hidden="true">
    {#each hexes as piece (piece.hex.id)}
        <polygon
            points={hexPoints(piece.center)}
            fill={piece.fill}
            stroke={piece.edge}
            stroke-width="1.2"
            data-hex={piece.hex.id}
        ></polygon>
    {/each}
    {#each hexes as { hex, center, cubes, startRailroad, marker, name, nameShift } (hex.id)}
        {#if hex.kind === HexKind.City}
            <polygon
                points={hexPoints(center, 32)}
                fill="var(--tp-plain)"
                stroke="var(--tp-city-edge)"
                stroke-width="1"
            ></polygon>
            {#if hex.id === DALLAS}
                <polygon
                    points={hexPoints(center, 36)}
                    fill="none"
                    stroke="var(--tp-railroad-tp)"
                    stroke-width="2.6"
                ></polygon>
                <rect
                    x={center.x - 13}
                    y={center.y - 33}
                    width="26"
                    height="10"
                    rx="2"
                    fill="var(--tp-railroad-tp)"
                ></rect>
                <text
                    class="figure"
                    x={center.x}
                    y={center.y - 25.3}
                    text-anchor="middle"
                    font-size="8.5"
                    fill="var(--tp-on-railroad)">T&amp;P</text
                >
            {/if}
        {:else if startRailroad}
            {@const id = startRailroad.toLowerCase()}
            <polygon
                points={hexPoints(center, 32)}
                fill="var(--tp-start-{id})"
                stroke="var(--tp-start-edge-{id})"
                stroke-width="1.2"
            ></polygon>
            <text
                class="figure heavy"
                x={center.x}
                y={center.y - 13}
                text-anchor="middle"
                font-size="12.5"
                fill="var(--tp-ink)">{RAILROAD_STYLE[startRailroad].short}</text
            >
            <text
                class="figure light"
                x={center.x}
                y={center.y - 2}
                text-anchor="middle"
                font-size="9.5"
                fill="var(--tp-ink)">{hex.name}</text
            >
        {/if}
        {#each coinCentres(hex) as coin, index (index)}
            <circle
                cx={center.x + coin.x}
                cy={center.y + coin.y}
                r={COIN_RADIUS}
                fill="var(--tp-coin)"
                stroke="var(--tp-coin-edge)"
                stroke-width="0.8"
            ></circle>
        {/each}
        {#if marker}
            {@const place = ranchMarkerPlace(cubes > 0)}
            <g
                class="marker"
                data-ranch-marker={hex.id}
                {@attach gameSession.motion.target(ranchKey(hex.id))}
            >
                <RanchMarker
                    center={{ x: center.x, y: center.y + place.y }}
                    radius={place.radius}
                />
            </g>
        {/if}
        {#each name as line, index (index)}
            <text
                class="figure"
                x={center.x + nameShift}
                y={center.y + (name.length === 2 ? 7 : 13) + index * 11.5}
                text-anchor="middle"
                font-size={nameFontSize(name)}
                fill="var(--tp-ink)">{line}</text
            >
        {/each}
    {/each}
</g>

<style>
    /* A Ranch marker lifts about its own centre. */
    .marker {
        transform-box: fill-box;
        transform-origin: center;
    }

    .figure {
        font-family: var(--tp-font-figures);
        font-weight: 700;
    }

    .heavy {
        font-weight: 800;
    }

    .light {
        font-weight: 600;
    }
</style>
