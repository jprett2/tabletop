<script lang="ts">
    import { BALKAN_MAP, type HexId } from '@tabletop/balkan-railways'
    import { hexCenter } from '$lib/utils/boardGeometry.js'
    import { lineWidth, nameLines } from '$lib/utils/hexLayout.js'
    import { nameHalo, nameInk } from '$lib/utils/hexStyle.js'

    // A city's name at its hex's foot, each line at the width the layout gives it, on a halo of
    // the hex's own fill.
    let { hexId, name }: { hexId: HexId; name: string } = $props()

    const center = $derived(hexCenter(hexId))
    const kind = $derived(BALKAN_MAP.kind(hexId))
</script>

<g transform="translate({center.x} {center.y})" aria-hidden="true" pointer-events="none">
    {#each nameLines(name) as line (line.text)}
        <text
            class="name"
            y={line.baseline}
            font-size={line.size}
            fill={nameInk(kind)}
            stroke={nameHalo(kind)}
            textLength={lineWidth(line)}
            lengthAdjust="spacingAndGlyphs">{line.text}</text
        >
    {/each}
</g>

<style>
    .name {
        font-family: var(--br-font-map);
        font-weight: 700;
        text-anchor: middle;
        paint-order: stroke;
        stroke-width: 3px;
        stroke-linejoin: round;
    }
</style>
