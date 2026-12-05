<script lang="ts">
    import { coloradoBoard, type Hex } from '@tabletop/colorado-midland'
    import { HEX_RADIUS, hexCenter, hexPoints } from '$lib/utils/boardGeometry.js'
    import { BADGE, centredBaseline, nameLegible, nameLines } from '$lib/utils/hexLayout.js'
    import { cityName, districtStyle } from '$lib/utils/style.js'

    // The scale the map is shown at: a name is drawn only where it reads (hexLayout.ts).
    let { viewScale }: { viewScale: number } = $props()

    const board = coloradoBoard()

    // Every kind of hex is a flat fill: normal tan, difficult sage, a pass off-white with a small
    // peak, a city lavender, a district its own printed colour.
    const FILLS: Readonly<Record<Exclude<Hex['terrain'], 'district'>, string>> = {
        normal: 'var(--cm-normal)',
        difficult: 'var(--cm-difficult)',
        pass: 'var(--cm-pass)',
        city: 'var(--cm-city)'
    }

    function fillOf(hex: Hex): string {
        return hex.terrain === 'district' ? districtStyle(hex.districtId).fill : FILLS[hex.terrain]
    }

    // A city or district prints its name at its foot; a district its value at its top left.
    type Label = { name: string; text: string; value?: number }

    function labelOf(hex: Hex): Label | undefined {
        if (hex.terrain === 'city') {
            return { name: cityName(hex.cityId), text: 'var(--cm-ink)' }
        }
        if (hex.terrain === 'district') {
            const style = districtStyle(hex.districtId)
            return { name: style.name, text: style.text, value: style.value }
        }
        return undefined
    }

    // A pass's small peak, below where its one cube sits.
    const PEAK = 'M-7 16 L-1.5 8 L1.5 11.5 L3.5 9.5 L8 16 Z'
</script>

<g class="hexes" aria-hidden="true">
    {#each board.hexes as hex (hex.id)}
        {@const center = hexCenter(hex.id)}
        <polygon
            points={hexPoints(center, HEX_RADIUS)}
            fill={fillOf(hex)}
            stroke="var(--cm-hex-edge)"
            stroke-width="1.4"
            data-hex={hex.id}
            data-terrain={hex.terrain}
        ></polygon>
    {/each}
    {#each board.hexes as hex (hex.id)}
        {@const center = hexCenter(hex.id)}
        {@const label = labelOf(hex)}
        {#if hex.terrain === 'pass'}
            <path d={PEAK} transform="translate({center.x} {center.y})" fill="var(--cm-pass-peak)"
            ></path>
        {:else if label}
            <g transform="translate({center.x} {center.y})">
                {#if nameLegible(label.name, viewScale)}
                    {#each nameLines(label.name) as line (line.text)}
                        <text
                            class="name"
                            x={line.x}
                            y={line.y}
                            font-size={line.fontSize.toFixed(2)}
                            fill={label.text}>{line.text}</text
                        >
                    {/each}
                {/if}
                {#if label.value !== undefined}
                    <circle
                        cx={BADGE.x}
                        cy={BADGE.y}
                        r={BADGE.r}
                        fill="var(--cm-badge)"
                        stroke="var(--cm-badge-ring)"
                        stroke-width="1.2"
                    ></circle>
                    <text
                        class="badge"
                        x={BADGE.x}
                        y={centredBaseline(BADGE.y, BADGE.fontSize)}
                        font-size={BADGE.fontSize}
                        fill="var(--cm-on-badge)">{label.value}</text
                    >
                {/if}
            </g>
        {/if}
    {/each}
</g>

<style>
    .name,
    .badge {
        font-family: var(--cm-font-map);
        font-weight: 700;
        text-anchor: middle;
    }
</style>
